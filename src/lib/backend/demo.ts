/**
 * Demo backend. Runs entirely in this browser with synthetic listeners and the
 * real matching code. Nothing is sent anywhere. Used for the public demo, for
 * design work and for browser tests. Never used as a fallback for production.
 */
import {
  BackendError,
  LIMITS,
  SHARE_FIELDS,
  type Backend,
  type ConnectionView,
  type Contact,
  type Entitlement,
  type FunnelEvent,
  type FunnelReport,
  type AdminOverview,
  type AdminReport,
  type VisitInfo,
  type MatchEvidence,
  type MatchView,
  type Me,
  type MusicProfile,
  type NotificationKind,
  type NotificationView,
  type Profile,
  type ProfileInput,
  type ReportReason,
  type RequestStatus,
  type RevealedInfo,
  type Session,
  type ShareField,
  type SocialPlatform,
} from '../contracts';
import {
  ALGORITHM_VERSION,
  compareProfiles,
  isSearchable,
  prepareProfile,
  THRESHOLDS,
} from '../matching';

const STORAGE_KEY = 'samewave.demo.v1';
const DAY = 24 * 60 * 60 * 1000;

interface DemoListener {
  id: string;
  nickname: string;
  music: MusicProfile;
  contact: Contact;
}

interface DemoMatch {
  id: string;
  listenerId: string;
  score: number;
  evidence: MatchEvidence;
  createdAt: string;
}

interface DemoRequest {
  id: string;
  matchId: string;
  direction: 'incoming' | 'outgoing';
  status: RequestStatus;
  createdAt: string;
  expiresAt: string;
  offeredFields: ShareField[];
}

interface DemoGrant {
  mine: ShareField[];
  theirs: ShareField[];
  connectedAt: string;
}

interface DemoState {
  session: Session | null;
  pendingEmail: string | null;
  profile: Profile | null;
  music: MusicProfile;
  contact: Contact | null;
  socials?: Contact[];
  asks?: Record<string, SocialPlatform[]>;
  consumed: number;
  listeners: DemoListener[];
  matches: DemoMatch[];
  requests: DemoRequest[];
  grants: Record<string, DemoGrant>;
  blocked: string[];
  notifications: NotificationView[];
  funnel: Partial<Record<FunnelEvent, number>>;
  traffic?: Record<string, number>;
  clockOffset: number;
  seq: number;
}

const emptyMusic = (): MusicProfile => ({ artists: [], tracks: [], genres: [], minutes: null });

function freshState(): DemoState {
  return {
    session: null,
    pendingEmail: null,
    profile: null,
    music: emptyMusic(),
    contact: null,
    consumed: 0,
    listeners: [],
    matches: [],
    requests: [],
    grants: {},
    blocked: [],
    notifications: [],
    funnel: {},
    clockOffset: 0,
    seq: 1,
  };
}

/** Invented names only. Any resemblance to real artists is unintended. */
const FILLER_ARTISTS = [
  'Hollow Coast',
  'Juniper Static',
  'Brass Meridian',
  'Okonkwo Twins',
  'Kaito Rain',
  'Ferrum',
];
const FILLER_TRACKS: [string, string][] = [
  ['Paper Moons', 'Hollow Coast'],
  ['Copper Wire', 'Juniper Static'],
  ['Longitude', 'Brass Meridian'],
  ['Harmattan', 'Okonkwo Twins'],
  ['Neon Koi', 'Kaito Rain'],
];
const DEMO_NICKNAMES = ['tapehiss', 'lowtide', 'nightbus', 'b-side', 'dialtone', 'afterglow'];
const DEMO_HANDLES = [
  'tapehiss.fm',
  'lowtide_',
  'nightbus.north',
  'bside.only',
  'dialtone',
  'afterglow',
];

export type DemoArrival = 'close' | 'similar' | 'different';

export interface DemoControls {
  /** A synthetic listener joins. Returns whether a visible match resulted. */
  listenerJoins(kind: DemoArrival): Promise<{ matched: boolean; score: number | null }>;
  /** The other listener in a match sends me a request. */
  theyRequest(matchId: string): Promise<void>;
  /** The other listener answers my pending request. */
  theyRespond(matchId: string, action: 'accept' | 'decline'): Promise<void>;
  advanceDays(days: number): Promise<void>;
  reset(): Promise<void>;
}

export class DemoBackend implements Backend {
  readonly mode = 'demo' as const;
  readonly googleEnabled = false;
  private state: DemoState;
  private listeners = new Set<(session: Session | null) => void>();
  private changeListeners = new Set<() => void>();

  constructor(
    private storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage,
  ) {
    this.state = this.load();
  }

  private load(): DemoState {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (raw) return { ...freshState(), ...(JSON.parse(raw) as DemoState) };
    } catch {
      // Corrupt demo state: start over.
    }
    return freshState();
  }

  private save() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Storage unavailable (private mode): demo still works for this page view.
    }
    this.changeListeners.forEach((fn) => fn());
  }

  /** Lets the UI refresh after demo controls change data. */
  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  private now(): number {
    return Date.now() + this.state.clockOffset;
  }
  private iso(): string {
    return new Date(this.now()).toISOString();
  }
  private id(prefix: string): string {
    this.state.seq += 1;
    return `${prefix}-${this.state.seq.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
  private bump(event: FunnelEvent) {
    this.state.funnel[event] = (this.state.funnel[event] ?? 0) + 1;
  }
  private requireSession(): Session {
    if (!this.state.session) throw new BackendError('not_authenticated');
    return this.state.session;
  }
  private notify(kind: NotificationKind, matchId: string | null, dedupe: string) {
    if (this.state.notifications.some((n) => n.id === dedupe)) return;
    this.state.notifications.unshift({
      id: dedupe,
      kind,
      matchId,
      createdAt: this.iso(),
      readAt: null,
    });
  }
  private expireRequests() {
    for (const request of this.state.requests) {
      if (request.status === 'pending' && new Date(request.expiresAt).getTime() <= this.now()) {
        request.status = 'expired';
        if (request.direction === 'outgoing') {
          this.notify('request_expired', request.matchId, `expired:${request.id}`);
        }
      }
    }
  }
  private entitlement(): Entitlement {
    const reserved = this.state.requests.filter(
      (r) => r.direction === 'outgoing' && r.status === 'pending',
    ).length;
    return {
      limit: LIMITS.freeConnections,
      consumed: this.state.consumed,
      reserved,
      unlimited: false,
    };
  }
  private searchable(): boolean {
    return isSearchable(prepareProfile(this.state.music));
  }
  private liveRequest(matchId: string): DemoRequest | undefined {
    return this.state.requests.find(
      (r) => r.matchId === matchId && (r.status === 'pending' || r.status === 'accepted'),
    );
  }
  private matchOrThrow(matchId: string): DemoMatch {
    const match = this.state.matches.find((m) => m.id === matchId);
    if (!match || this.state.blocked.includes(match.listenerId))
      throw new BackendError('not_available');
    return match;
  }
  private socials(): Contact[] {
    return this.state.socials ?? (this.state.contact ? [this.state.contact] : []);
  }
  private checkSocialFields(clean: ShareField[]) {
    const have = new Set(this.socials().map((s) => s.platform));
    if (clean.includes('social') && have.size === 0) throw new BackendError('invalid_input');
    for (const f of clean)
      if (f.startsWith('social:') && !have.has(f.slice(7) as SocialPlatform))
        throw new BackendError('invalid_input');
  }
  private validateFields(fields: ShareField[]): ShareField[] {
    const clean = SHARE_FIELDS.filter((f) => fields.includes(f));
    if (!clean.includes('nickname')) throw new BackendError('invalid_input');
    this.checkSocialFields(clean);
    return clean;
  }

  /** Re-score every synthetic listener against my current list. */
  private rematch() {
    if (!this.searchable() || !this.state.profile?.discoverable) return;
    for (const listener of this.state.listeners) {
      if (this.state.blocked.includes(listener.id)) continue;
      const result = compareProfiles(this.state.music, listener.music);
      const existing = this.state.matches.find((m) => m.listenerId === listener.id);
      if (!result) {
        if (existing && !this.liveRequest(existing.id)) {
          this.state.matches = this.state.matches.filter((m) => m !== existing);
        }
        continue;
      }
      if (existing) {
        existing.score = result.score;
        existing.evidence = result.evidence;
      } else {
        const match: DemoMatch = {
          id: this.id('match'),
          listenerId: listener.id,
          score: result.score,
          evidence: result.evidence,
          createdAt: this.iso(),
        };
        this.state.matches.push(match);
        if (result.score >= THRESHOLDS.dashboard) this.bump('match_created');
      }
      const match = this.state.matches.find((m) => m.listenerId === listener.id)!;
      if (match.score >= THRESHOLDS.alert) this.notify('new_match', match.id, `match:${match.id}`);
    }
  }

  // ── Auth ────────────────────────────────────────────────────────────────
  async getSession() {
    return this.state.session;
  }
  onAuthChange(listener: (session: Session | null) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private emitAuth() {
    this.listeners.forEach((fn) => fn(this.state.session));
  }
  async signInWithEmail(email: string) {
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new BackendError('invalid_input');
    this.state.pendingEmail = email.trim().toLowerCase();
    this.save();
  }
  async verifyEmailCode(email: string, code: string) {
    if (!/^\d{6}$/.test(code)) throw new BackendError('invalid_input');
    this.state.session = { userId: 'demo-user', email: email.trim().toLowerCase() };
    this.state.pendingEmail = null;
    this.save();
    this.emitAuth();
  }
  async signInWithGoogle() {
    throw new BackendError('not_available');
  }
  async signOut() {
    this.state.session = null;
    this.save();
    this.emitAuth();
  }

  // ── Profile ─────────────────────────────────────────────────────────────
  async getMe(): Promise<Me> {
    this.requireSession();
    this.expireRequests();
    return {
      profile: this.state.profile,
      music: this.state.music,
      contact: this.socials()[0] ?? null,
      socials: this.socials(),
      entitlement: this.entitlement(),
      searchable: this.searchable(),
      isAdmin: true,
    };
  }
  async saveProfile(input: ProfileInput) {
    this.requireSession();
    const nickname = input.nickname.trim();
    if (!input.adultAttested) throw new BackendError('invalid_input');
    if (nickname.length < LIMITS.nicknameMin || nickname.length > LIMITS.nicknameMax) {
      throw new BackendError('invalid_input');
    }
    if (!this.state.profile) this.bump('signup');
    this.state.profile = {
      nickname,
      adultAttested: true,
      discoverable: input.discoverable,
      emailAlerts: input.emailAlerts,
      createdAt: this.state.profile?.createdAt ?? this.iso(),
    };
    this.rematch();
    this.save();
  }
  async saveMusic(music: MusicProfile) {
    this.requireSession();
    const prepared = prepareProfile(music);
    const wasSearchable = this.searchable();
    this.state.music = {
      artists: prepared.artists.map((a) => ({ name: a.display })),
      tracks: music.tracks
        .map((t) => ({ title: t.title.trim(), artist: t.artist.trim() }))
        .filter((t) => t.title && t.artist)
        .slice(0, LIMITS.maxTracks),
      genres: prepared.genres.map((g) => ({ name: g.display })),
      minutes: music.minutes,
    };
    if (!wasSearchable && this.searchable()) {
      this.bump('profile_completed');
      this.bump('waiting');
    }
    this.rematch();
    this.save();
  }
  async setDiscoverable(value: boolean) {
    this.requireSession();
    if (!this.state.profile) throw new BackendError('profile_incomplete');
    this.state.profile.discoverable = value;
    if (value) this.rematch();
    this.save();
  }
  async setEmailAlerts(value: boolean) {
    this.requireSession();
    if (!this.state.profile) throw new BackendError('profile_incomplete');
    this.state.profile.emailAlerts = value;
    this.save();
  }
  async saveContact(contact: Contact | null) {
    this.requireSession();
    if (contact && (!contact.handle.trim() || contact.handle.length > LIMITS.handleMax)) {
      throw new BackendError('invalid_input');
    }
    if (!contact) {
      this.state.socials = [];
      for (const grant of Object.values(this.state.grants)) {
        grant.mine = grant.mine.filter((f) => f !== 'social' && !f.startsWith('social:'));
      }
    } else {
      const clean = { platform: contact.platform, handle: contact.handle.trim() };
      this.state.socials = [...this.socials().filter((s) => s.platform !== clean.platform), clean];
    }
    this.state.contact = this.socials()[0] ?? null;
    this.save();
  }

  async removeSocial(platform: SocialPlatform) {
    this.requireSession();
    this.state.socials = this.socials().filter((s) => s.platform !== platform);
    this.state.contact = this.state.socials[0] ?? null;
    for (const grant of Object.values(this.state.grants)) {
      grant.mine = grant.mine.filter((f) => f !== `social:${platform}`);
    }
    this.save();
  }

  async askSocial(matchId: string, platform: SocialPlatform) {
    this.requireSession();
    if (!this.state.grants[matchId]) throw new BackendError('not_available');
    const asks = { ...(this.state.asks ?? {}) };
    asks[matchId] = [...new Set([...(asks[matchId] ?? []), platform])];
    this.state.asks = asks;
    this.save();
  }

  // ── Matches and requests ────────────────────────────────────────────────
  async listMatches(): Promise<MatchView[]> {
    this.requireSession();
    this.expireRequests();
    const paused = !this.state.profile?.discoverable;
    return this.state.matches
      .filter((m) => !this.state.blocked.includes(m.listenerId))
      .map((m) => {
        const request = [...this.state.requests].reverse().find((r) => r.matchId === m.id) ?? null;
        const connected = Boolean(this.state.grants[m.id]);
        return { m, request, connected };
      })
      .filter(({ m, request, connected }) =>
        connected || request ? true : !paused && m.score >= THRESHOLDS.suggest,
      )
      .map(({ m, request, connected }) => ({
        matchId: m.id,
        score: m.score,
        algorithmVersion: ALGORITHM_VERSION,
        evidence: m.evidence,
        createdAt: m.createdAt,
        request: request
          ? {
              id: request.id,
              direction: request.direction,
              status: request.status,
              createdAt: request.createdAt,
              expiresAt: request.expiresAt,
              offeredFields: request.offeredFields,
            }
          : null,
        connected,
      }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.createdAt.localeCompare(b.createdAt) ||
          a.matchId.localeCompare(b.matchId),
      );
  }

  async sendRequest(matchId: string, fields: ShareField[]) {
    this.requireSession();
    this.expireRequests();
    if (!this.state.profile || !this.searchable()) throw new BackendError('profile_incomplete');
    if (!this.state.profile.discoverable) throw new BackendError('not_available');
    this.matchOrThrow(matchId);
    if (this.liveRequest(matchId)) throw new BackendError('not_available');
    const clean = this.validateFields(fields);
    const e = this.entitlement();
    if (!e.unlimited && e.consumed + e.reserved >= e.limit) {
      this.bump('quota_reached');
      this.save();
      throw new BackendError('quota_exhausted');
    }
    this.state.requests.push({
      id: this.id('req'),
      matchId,
      direction: 'outgoing',
      status: 'pending',
      createdAt: this.iso(),
      expiresAt: new Date(this.now() + LIMITS.requestExpiryDays * DAY).toISOString(),
      offeredFields: clean,
    });
    this.bump('request_sent');
    this.save();
  }

  async respondToRequest(requestId: string, action: 'accept' | 'decline', fields: ShareField[]) {
    this.requireSession();
    this.expireRequests();
    const request = this.state.requests.find((r) => r.id === requestId);
    if (!request || request.direction !== 'incoming' || request.status !== 'pending') {
      throw new BackendError('not_available');
    }
    this.matchOrThrow(request.matchId);
    if (action === 'decline') {
      request.status = 'declined';
    } else {
      const clean = this.validateFields(fields);
      request.status = 'accepted';
      this.state.grants[request.matchId] = {
        mine: clean,
        theirs: request.offeredFields,
        connectedAt: this.iso(),
      };
      this.bump('request_accepted');
    }
    this.save();
  }

  async cancelRequest(requestId: string) {
    this.requireSession();
    const request = this.state.requests.find((r) => r.id === requestId);
    if (!request || request.direction !== 'outgoing' || request.status !== 'pending') {
      throw new BackendError('not_available');
    }
    request.status = 'cancelled';
    this.save();
  }

  async listConnections(): Promise<ConnectionView[]> {
    this.requireSession();
    return Object.entries(this.state.grants)
      .map(([matchId, grant]): ConnectionView | null => {
        const match = this.state.matches.find((m) => m.id === matchId);
        const listener = this.state.listeners.find((l) => l.id === match?.listenerId);
        if (!match || !listener || this.state.blocked.includes(listener.id)) return null;
        const theirs: RevealedInfo = {};
        if (grant.theirs.includes('nickname')) theirs.nickname = listener.nickname;
        if (
          grant.theirs.includes('social') ||
          grant.theirs.includes(`social:${listener.contact.platform}`)
        ) {
          theirs.social = listener.contact;
          theirs.socials = [listener.contact];
        }
        if (grant.theirs.includes('top_lists'))
          theirs.topLists = { ...listener.music, minutes: null };
        return {
          matchId,
          score: match.score,
          connectedAt: grant.connectedAt,
          theirs,
          mine: grant.mine,
          asksToMe: [] as SocialPlatform[],
          myAsks: this.state.asks?.[matchId] ?? [],
        };
      })
      .filter((c): c is ConnectionView => c !== null);
  }

  async updateSharing(matchId: string, fields: ShareField[]) {
    this.requireSession();
    const grant = this.state.grants[matchId];
    if (!grant) throw new BackendError('not_available');
    const clean = SHARE_FIELDS.filter((f) => fields.includes(f));
    this.checkSocialFields(clean);
    grant.mine = clean;
    this.save();
  }

  async blockMatch(matchId: string) {
    this.requireSession();
    const match = this.state.matches.find((m) => m.id === matchId);
    if (!match) throw new BackendError('not_available');
    this.state.blocked.push(match.listenerId);
    delete this.state.grants[matchId];
    for (const request of this.state.requests) {
      if (request.matchId === matchId && request.status === 'pending') request.status = 'cancelled';
    }
    this.save();
  }

  async reportMatch(matchId: string, _reason: ReportReason, details: string) {
    this.requireSession();
    if (details.length > 1000) throw new BackendError('invalid_input');
    if (!this.state.matches.some((m) => m.id === matchId)) throw new BackendError('not_available');
    // Demo: reports are not stored.
  }

  async listNotifications() {
    this.requireSession();
    this.expireRequests();
    return this.state.notifications.slice(0, 50);
  }
  async markNotificationsRead(ids: string[]) {
    this.requireSession();
    for (const n of this.state.notifications) {
      if (ids.includes(n.id) && !n.readAt) n.readAt = this.iso();
    }
    this.save();
  }

  async exportMyData() {
    const session = this.requireSession();
    return {
      exportedAt: this.iso(),
      note: 'Demo export. This data only exists in this browser.',
      account: { email: session.email },
      profile: this.state.profile,
      music: this.state.music,
      socials: this.socials(),
      entitlement: this.entitlement(),
      requests: this.state.requests.map(({ direction, status, createdAt, offeredFields }) => ({
        direction,
        status,
        createdAt,
        offeredFields,
      })),
      sharing: Object.values(this.state.grants).map((g) => ({
        fields: g.mine,
        since: g.connectedAt,
      })),
    };
  }

  async deleteAccount() {
    this.requireSession();
    this.state = freshState();
    this.save();
    this.emitAuth();
  }

  async trackEvent(event: 'visit' | 'share') {
    this.bump(event);
    this.save();
  }

  async adminFunnel(): Promise<FunnelReport> {
    const events: FunnelEvent[] = [
      'visit',
      'signup',
      'profile_completed',
      'waiting',
      'match_created',
      'request_sent',
      'request_accepted',
      'share',
      'quota_reached',
    ];
    const totals = Object.fromEntries(events.map((e) => [e, this.state.funnel[e] ?? 0])) as Record<
      FunnelEvent,
      number
    >;
    const today = this.iso().slice(0, 10);
    const visible = this.state.matches.filter((m) => m.score >= THRESHOLDS.dashboard).length;
    return {
      generatedAt: this.iso(),
      totals,
      matchCoverage: {
        searchableProfiles: this.searchable() ? 1 : 0,
        withMatch: visible > 0 ? 1 : 0,
      },
      medianHoursToFirstMatch: null,
      daily: events
        .filter((e) => totals[e] > 0)
        .map((event) => ({ day: today, event, count: totals[event] })),
    };
  }

  async trackVisit(visit: VisitInfo) {
    const key = `${visit.source}|${visit.campaign}|${visit.device}|${visit.region}`;
    this.state.traffic = {
      ...(this.state.traffic ?? {}),
      [key]: ((this.state.traffic ?? {})[key] ?? 0) + 1,
    };
    this.bump('visit');
    this.save();
  }

  async adminOverview(days: number): Promise<AdminOverview> {
    const span = Math.min(Math.max(Math.round(days) || 30, 1), 365);
    const traffic = Object.entries(this.state.traffic ?? {});
    const group = (
      pick: (parts: string[]) => string,
      filter: (parts: string[]) => boolean = () => true,
    ) => {
      const totals = new Map<string, number>();
      for (const [key, n] of traffic) {
        const parts = key.split('|');
        if (filter(parts)) totals.set(pick(parts), (totals.get(pick(parts)) ?? 0) + n);
      }
      return [...totals]
        .map(([name, visits]) => ({ name, visits }))
        .sort((a, b) => b.visits - a.visits);
    };
    const visits = traffic.reduce((sum, [, n]) => sum + n, 0);
    const signups = this.state.funnel.signup ?? 0;
    const today = new Date(this.iso());
    const daily = Array.from({ length: span }, (_, i) => {
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() - (span - 1 - i));
      const last = i === span - 1;
      return {
        day: d.toISOString().slice(0, 10),
        visits: last ? visits : 0,
        signups: last ? signups : 0,
      };
    });
    const visible = this.state.matches.filter((m) => m.score >= THRESHOLDS.dashboard).length;
    return {
      generatedAt: this.iso(),
      days: span,
      totals: {
        visits,
        visitsPrevious: 0,
        signups,
        shares: this.state.funnel.share ?? 0,
        accounts: this.state.session ? 1 : 0,
        profiles: this.state.profile ? 1 : 0,
        searchable: this.searchable() ? 1 : 0,
        withMatch: visible > 0 ? 1 : 0,
        matches: visible,
        requests: this.state.funnel.request_sent ?? 0,
        connections: this.state.funnel.request_accepted ?? 0,
        openReports: 0,
      },
      daily,
      sources: group((p) => p[0]!).slice(0, 10),
      campaigns: group(
        (p) => `${p[0]} / ${p[1]}`,
        (p) => p[1] !== '',
      ).slice(0, 10),
      devices: group((p) => p[2]!),
      regions: group((p) => p[3]!).slice(0, 12),
    };
  }

  async adminReports(): Promise<AdminReport[]> {
    // Demo: reports are not stored, so the queue is always empty.
    return [];
  }

  async savePushSubscription() {
    // Demo: nothing is sent; the browser subscription stays local.
  }
  async deletePushSubscription() {}

  async adminResolveReport() {
    throw new BackendError('not_available');
  }

  // ── Demo controls ───────────────────────────────────────────────────────
  readonly controls: DemoControls = {
    listenerJoins: async (kind) => {
      const mine = this.state.music;
      const n = this.state.listeners.length;
      const filler = (i: number) => FILLER_ARTISTS[(n + i) % FILLER_ARTISTS.length]!;
      const fillerTrack = (i: number) => {
        const [title, artist] = FILLER_TRACKS[(n + i) % FILLER_TRACKS.length]!;
        return { title, artist };
      };
      const a = mine.artists;
      const t = mine.tracks;
      let music: MusicProfile;
      if (kind === 'close') {
        music = {
          artists: [a[1], a[0], a[2], a[3], { name: filler(0) }].filter(
            Boolean,
          ) as MusicProfile['artists'],
          tracks: [t[0], t[1], t[2], fillerTrack(0), t[4]].filter(
            Boolean,
          ) as MusicProfile['tracks'],
          genres: mine.genres.slice(0, 4),
          minutes: null,
        };
      } else if (kind === 'similar') {
        music = {
          artists: [a[0], a[2], a[1], { name: filler(1) }, a[3]].filter(
            Boolean,
          ) as MusicProfile['artists'],
          tracks: [t[0], t[2], fillerTrack(1), t[1], fillerTrack(2)].filter(
            Boolean,
          ) as MusicProfile['tracks'],
          genres: mine.genres.slice(0, 2),
          minutes: null,
        };
      } else {
        music = {
          artists: FILLER_ARTISTS.slice(0, 5).map((name) => ({ name })),
          tracks: FILLER_TRACKS.map(([title, artist]) => ({ title, artist })),
          genres: [{ name: 'Jazz Fusion' }, { name: 'Afrobeat' }],
          minutes: null,
        };
      }
      const listener: DemoListener = {
        id: this.id('listener'),
        nickname: DEMO_NICKNAMES[n % DEMO_NICKNAMES.length]!,
        music,
        contact: { platform: 'instagram', handle: DEMO_HANDLES[n % DEMO_HANDLES.length]! },
      };
      this.state.listeners.push(listener);
      this.rematch();
      this.save();
      const match = this.state.matches.find((m) => m.listenerId === listener.id);
      const visible = Boolean(match && match.score >= THRESHOLDS.dashboard);
      return { matched: visible, score: match?.score ?? null };
    },
    theyRequest: async (matchId) => {
      this.matchOrThrow(matchId);
      if (this.liveRequest(matchId)) throw new BackendError('not_available');
      const request: DemoRequest = {
        id: this.id('req'),
        matchId,
        direction: 'incoming',
        status: 'pending',
        createdAt: this.iso(),
        expiresAt: new Date(this.now() + LIMITS.requestExpiryDays * DAY).toISOString(),
        offeredFields: ['nickname', 'social'],
      };
      this.state.requests.push(request);
      this.notify('request_received', matchId, `request:${request.id}`);
      this.save();
    },
    theyRespond: async (matchId, action) => {
      const request = this.state.requests.find(
        (r) => r.matchId === matchId && r.direction === 'outgoing' && r.status === 'pending',
      );
      if (!request) throw new BackendError('not_available');
      if (action === 'accept') {
        request.status = 'accepted';
        this.state.consumed += 1;
        this.state.grants[matchId] = {
          mine: request.offeredFields,
          theirs: ['nickname', 'social', 'top_lists'],
          connectedAt: this.iso(),
        };
        this.bump('request_accepted');
        this.notify('request_accepted', matchId, `accepted:${request.id}`);
      } else {
        request.status = 'declined';
        this.notify('request_declined', matchId, `declined:${request.id}`);
      }
      this.save();
    },
    advanceDays: async (days) => {
      this.state.clockOffset += days * DAY;
      this.expireRequests();
      this.save();
    },
    reset: async () => {
      this.state = freshState();
      this.save();
      this.emitAuth();
    },
  };
}
