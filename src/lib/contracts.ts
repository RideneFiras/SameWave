/**
 * Shared contracts between the UI, the demo backend and the Supabase backend.
 * The Supabase RPCs described in CONTRACTS.md return these shapes as JSON.
 */

export interface ArtistEntry {
  name: string;
}
export interface TrackEntry {
  title: string;
  /** Artist credit as typed or imported. Required for a track to be saved. */
  artist: string;
}
export interface GenreEntry {
  name: string;
}

/** Order in each array is the rank: index 0 is rank 1. */
export interface MusicProfile {
  artists: ArtistEntry[];
  tracks: TrackEntry[];
  genres: GenreEntry[];
  /** Shown to the owner only. Never used for matching. */
  minutes: number | null;
}

export const LIMITS = {
  maxArtists: 20,
  maxTracks: 20,
  maxGenres: 10,
  minCoreItems: 5,
  minSharedCore: 1,
  nicknameMin: 2,
  nicknameMax: 24,
  nameMax: 120,
  handleMax: 60,
  freeConnections: 5,
  requestExpiryDays: 7,
} as const;

export type SocialPlatform =
  'instagram' | 'x' | 'tiktok' | 'snapchat' | 'discord' | 'lastfm' | 'other';
export const SOCIAL_PLATFORMS: readonly SocialPlatform[] = [
  'instagram',
  'x',
  'tiktok',
  'snapchat',
  'discord',
  'lastfm',
  'other',
];

/** 'social' (legacy) shares every social; 'social:<platform>' shares one. */
export type ShareField = 'nickname' | 'social' | 'top_lists' | `social:${SocialPlatform}`;
export const SHARE_FIELDS: readonly ShareField[] = [
  'nickname',
  'social',
  'top_lists',
  ...SOCIAL_PLATFORMS.map((p) => `social:${p}` as const),
];
export const socialField = (p: SocialPlatform): ShareField => `social:${p}`;

export interface Contact {
  platform: SocialPlatform;
  handle: string;
}

export interface Profile {
  nickname: string;
  adultAttested: boolean;
  discoverable: boolean;
  emailAlerts: boolean;
  createdAt: string;
}

export interface Entitlement {
  limit: number;
  consumed: number;
  reserved: number;
  /** True when the founder has enabled the temporary launch mode on the server. */
  unlimited: boolean;
}

export interface Me {
  profile: Profile | null;
  music: MusicProfile;
  /** First saved social, kept for older screens. */
  contact: Contact | null;
  /** Every saved social, one per platform. */
  socials: Contact[];
  entitlement: Entitlement;
  /** True when the music profile meets the minimum needed for matching. */
  searchable: boolean;
  isAdmin: boolean;
}

export interface CategoryEvidence {
  /** 0..1 similarity for the category, or null when not comparable. */
  similarity: number | null;
  shared: string[];
}

export interface MatchEvidence {
  artists: CategoryEvidence;
  tracks: CategoryEvidence;
  genres: CategoryEvidence;
  /** True when only one of artists/tracks was comparable and the score was capped. */
  capped: boolean;
  comparedDepth: { artists: number; tracks: number; genres: number };
}

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';

export interface RequestSummary {
  id: string;
  direction: 'incoming' | 'outgoing';
  status: RequestStatus;
  createdAt: string;
  expiresAt: string;
  /** Fields the sender offered to share. */
  offeredFields: ShareField[];
}

export interface MatchView {
  matchId: string;
  score: number;
  algorithmVersion: string;
  evidence: MatchEvidence;
  createdAt: string;
  request: RequestSummary | null;
  connected: boolean;
}

export interface RevealedInfo {
  nickname?: string;
  social?: Contact;
  socials?: Contact[];
  topLists?: MusicProfile;
}

export interface ConnectionView {
  matchId: string;
  score: number;
  connectedAt: string;
  /** What the other listener currently shares with me. */
  theirs: RevealedInfo;
  /** Fields I currently share with them. */
  mine: ShareField[];
  /** Platforms they asked me for, and platforms I asked them for. */
  asksToMe?: SocialPlatform[];
  myAsks?: SocialPlatform[];
}

export type NotificationKind =
  | 'new_match'
  | 'request_received'
  | 'request_accepted'
  | 'request_declined'
  | 'request_expired'
  | 'social_requested';

export interface NotificationView {
  id: string;
  kind: NotificationKind;
  matchId: string | null;
  createdAt: string;
  readAt: string | null;
}

export type ReportReason = 'harassment' | 'spam' | 'impersonation' | 'underage' | 'other';

export type FunnelEvent =
  | 'visit'
  | 'signup'
  | 'profile_completed'
  | 'waiting'
  | 'match_created'
  | 'request_sent'
  | 'request_accepted'
  | 'share'
  | 'quota_reached';

export interface FunnelReport {
  generatedAt: string;
  totals: Record<FunnelEvent, number>;
  matchCoverage: { searchableProfiles: number; withMatch: number };
  medianHoursToFirstMatch: number | null;
  daily: { day: string; event: FunnelEvent; count: number }[];
}

/** Where a visit came from. All fields are coarse buckets; nothing identifies a person. */
export interface VisitInfo {
  source: string;
  medium: string;
  campaign: string;
  device: 'phone' | 'tablet' | 'desktop';
  /** IANA time zone such as Europe/Paris, used as a rough region. */
  region: string;
}

export interface NamedCount {
  name: string;
  visits: number;
}

export interface AdminOverview {
  generatedAt: string;
  days: number;
  totals: {
    visits: number;
    visitsPrevious: number;
    signups: number;
    shares: number;
    accounts: number;
    profiles: number;
    searchable: number;
    withMatch: number;
    matches: number;
    requests: number;
    connections: number;
    openReports: number;
    notificationsOn?: number;
    matchedPeople?: number;
    matchedPairs?: number;
    suggestedPeople?: number;
    suggestedPairs?: number;
    notificationDevices?: number;
    pushesSent?: number;
  };
  daily: { day: string; visits: number; signups: number }[];
  sources: NamedCount[];
  campaigns: NamedCount[];
  devices: NamedCount[];
  regions: NamedCount[];
}

export interface AdminReport {
  id: string;
  createdAt: string;
  reason: ReportReason;
  details: string;
  /** Short stable reference to the reported account, never its id. */
  reportedRef: string | null;
  reportedGone: boolean;
  reportsAgainst: number;
}

export type ErrorCode =
  | 'not_authenticated'
  | 'profile_incomplete'
  | 'invalid_input'
  | 'rate_limited'
  | 'quota_exhausted'
  | 'not_available'
  | 'not_allowed'
  | 'network'
  | 'unknown';

export class BackendError extends Error {
  code: ErrorCode;
  constructor(code: ErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
    this.name = 'BackendError';
  }
}

export interface Session {
  userId: string;
  /** Sign-in email. Shown to the owner in settings only; never shared. */
  email: string | null;
}

export interface ProfileInput {
  nickname: string;
  adultAttested: boolean;
  discoverable: boolean;
  emailAlerts: boolean;
}

export interface Backend {
  readonly mode: 'demo' | 'supabase';

  getSession(): Promise<Session | null>;
  onAuthChange(listener: (session: Session | null) => void): () => void;
  /** Sends a one-time sign-in link/code to the address. */
  signInWithEmail(email: string): Promise<void>;
  /** Completes sign-in with the emailed 6-digit code. */
  verifyEmailCode(email: string, code: string): Promise<void>;
  googleEnabled: boolean;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;

  getMe(): Promise<Me>;
  saveProfile(input: ProfileInput): Promise<void>;
  saveMusic(music: MusicProfile): Promise<void>;
  setDiscoverable(value: boolean): Promise<void>;
  setEmailAlerts(value: boolean): Promise<void>;
  /** Saves one platform's handle; null removes every social. */
  saveContact(contact: Contact | null): Promise<void>;
  removeSocial(platform: SocialPlatform): Promise<void>;
  /** Ask a connection for one platform. Repeating is a no-op. */
  askSocial(matchId: string, platform: SocialPlatform): Promise<void>;

  listMatches(): Promise<MatchView[]>;
  sendRequest(matchId: string, fields: ShareField[]): Promise<void>;
  respondToRequest(
    requestId: string,
    action: 'accept' | 'decline',
    fields: ShareField[],
  ): Promise<void>;
  cancelRequest(requestId: string): Promise<void>;
  listConnections(): Promise<ConnectionView[]>;
  /** Replaces the set of fields I share with this connection; empty revokes all. */
  updateSharing(matchId: string, fields: ShareField[]): Promise<void>;
  blockMatch(matchId: string): Promise<void>;
  reportMatch(matchId: string, reason: ReportReason, details: string): Promise<void>;

  listNotifications(): Promise<NotificationView[]>;
  markNotificationsRead(ids: string[]): Promise<void>;

  exportMyData(): Promise<unknown>;
  deleteAccount(): Promise<void>;

  trackEvent(event: 'visit' | 'share'): Promise<void>;
  adminFunnel(): Promise<FunnelReport>;
  /** Counts one human visit. Callers filter bots and count once per browser session. */
  trackVisit(visit: VisitInfo): Promise<void>;
  adminOverview(days: number): Promise<AdminOverview>;
  adminReports(): Promise<AdminReport[]>;
  adminResolveReport(id: string, action: 'dismiss' | 'pause'): Promise<void>;
  savePushSubscription(sub: { endpoint: string; p256dh: string; auth: string }): Promise<void>;
  deletePushSubscription(endpoint: string): Promise<void>;
}
