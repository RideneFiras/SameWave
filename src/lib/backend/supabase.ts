/**
 * Supabase backend. Uses only the publishable key, Supabase Auth and the RPCs
 * documented in CONTRACTS.md. No table is read or written directly.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  BackendError,
  type Backend,
  type ConnectionView,
  type Contact,
  type ErrorCode,
  type FunnelReport,
  type AdminOverview,
  type AdminReport,
  type VisitInfo,
  type SocialPlatform,
  type MatchView,
  type Me,
  type MusicProfile,
  type NotificationView,
  type ProfileInput,
  type ReportReason,
  type Session,
  type ShareField,
} from '../contracts';

const KNOWN_CODES: ErrorCode[] = [
  'not_authenticated',
  'profile_incomplete',
  'invalid_input',
  'rate_limited',
  'quota_exhausted',
  'not_available',
  'not_allowed',
];

function toError(error: { message?: string; code?: string; status?: number } | null): BackendError {
  const message = error?.message ?? '';
  const known = KNOWN_CODES.find((code) => message === code || message.startsWith(`${code}:`));
  if (known) return new BackendError(known);
  if (error?.status === 429 || /rate limit/i.test(message)) return new BackendError('rate_limited');
  if (error?.code === 'PGRST301' || error?.status === 401) return new BackendError('not_authenticated');
  if (/fetch|network/i.test(message)) return new BackendError('network');
  return new BackendError('unknown');
}

export interface SupabaseBackendOptions {
  url: string;
  publishableKey: string;
  googleEnabled: boolean;
}

export class SupabaseBackend implements Backend {
  readonly mode = 'supabase' as const;
  readonly googleEnabled: boolean;
  private client: SupabaseClient;

  constructor(options: SupabaseBackendOptions) {
    this.googleEnabled = options.googleEnabled;
    this.client = createClient(options.url, options.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    });
  }

  private async rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    let result;
    try {
      result = await this.client.rpc(name, args);
    } catch {
      throw new BackendError('network');
    }
    if (result.error) throw toError(result.error);
    return result.data as T;
  }

  async getSession(): Promise<Session | null> {
    const { data } = await this.client.auth.getSession();
    const user = data.session?.user;
    return user ? { userId: user.id, email: user.email ?? null } : null;
  }

  onAuthChange(listener: (session: Session | null) => void) {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      listener(user ? { userId: user.id, email: user.email ?? null } : null);
    });
    return () => data.subscription.unsubscribe();
  }

  async signInWithEmail(email: string) {
    const { error } = await this.client.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw toError(error);
  }

  async verifyEmailCode(email: string, code: string) {
    const { error } = await this.client.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    if (error) throw new BackendError('invalid_input');
  }

  async signInWithGoogle() {
    if (!this.googleEnabled) throw new BackendError('not_available');
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw toError(error);
  }

  async signOut() {
    await this.client.auth.signOut();
  }

  async getMe() {
    const me = await this.rpc<Me>('get_me');
    if (me && !Array.isArray(me.socials)) me.socials = me.contact ? [me.contact] : [];
    return me;
  }
  async saveProfile(input: ProfileInput) {
    await this.rpc('save_profile', {
      p_nickname: input.nickname,
      p_adult: input.adultAttested,
      p_discoverable: input.discoverable,
      p_email_alerts: input.emailAlerts,
    });
  }
  async saveMusic(music: MusicProfile) {
    await this.rpc('save_music', {
      p_artists: music.artists,
      p_tracks: music.tracks,
      p_genres: music.genres,
      p_minutes: music.minutes,
    });
  }
  async setDiscoverable(value: boolean) {
    await this.rpc('set_discoverable', { p_value: value });
  }
  async setEmailAlerts(value: boolean) {
    await this.rpc('set_email_alerts', { p_value: value });
  }
  async removeSocial(platform: SocialPlatform) {
    await this.rpc('save_contact', { p_platform: platform, p_handle: null });
  }
  async askSocial(matchId: string, platform: SocialPlatform) {
    await this.rpc('ask_social', { p_match_id: matchId, p_platform: platform });
  }
  async saveContact(contact: Contact | null) {
    await this.rpc('save_contact', {
      p_platform: contact?.platform ?? null,
      p_handle: contact?.handle ?? null,
    });
  }

  async listMatches() {
    return (await this.rpc<MatchView[] | null>('get_matches')) ?? [];
  }
  async sendRequest(matchId: string, fields: ShareField[]) {
    await this.rpc('send_request', { p_match_id: matchId, p_fields: fields });
  }
  async respondToRequest(requestId: string, action: 'accept' | 'decline', fields: ShareField[]) {
    await this.rpc('respond_request', { p_request_id: requestId, p_action: action, p_fields: fields });
  }
  async cancelRequest(requestId: string) {
    await this.rpc('cancel_request', { p_request_id: requestId });
  }
  async listConnections() {
    return (await this.rpc<ConnectionView[] | null>('get_connections')) ?? [];
  }
  async updateSharing(matchId: string, fields: ShareField[]) {
    await this.rpc('update_sharing', { p_match_id: matchId, p_fields: fields });
  }
  async blockMatch(matchId: string) {
    await this.rpc('block_match', { p_match_id: matchId });
  }
  async reportMatch(matchId: string, reason: ReportReason, details: string) {
    await this.rpc('report_match', { p_match_id: matchId, p_reason: reason, p_details: details });
  }

  async listNotifications() {
    return (await this.rpc<NotificationView[] | null>('get_notifications')) ?? [];
  }
  async markNotificationsRead(ids: string[]) {
    if (ids.length) await this.rpc('mark_notifications_read', { p_ids: ids });
  }

  exportMyData() {
    return this.rpc<unknown>('export_my_data');
  }
  async deleteAccount() {
    await this.rpc('delete_my_account');
    await this.client.auth.signOut({ scope: 'local' });
  }

  async trackEvent(event: 'visit' | 'share') {
    try {
      await this.rpc('track_event', { p_event: event });
    } catch {
      // Counting must never break the page.
    }
  }
  adminFunnel() {
    return this.rpc<FunnelReport>('admin_funnel');
  }
  async trackVisit(visit: VisitInfo) {
    try {
      await this.rpc('track_visit', {
        p_source: visit.source,
        p_medium: visit.medium,
        p_campaign: visit.campaign,
        p_device: visit.device,
        p_region: visit.region,
      });
    } catch {
      // Counting must never break the page.
    }
  }
  adminOverview(days: number) {
    return this.rpc<AdminOverview>('admin_overview', { p_days: days });
  }
  adminReports() {
    return this.rpc<AdminReport[]>('admin_reports');
  }
  async savePushSubscription(sub: { endpoint: string; p256dh: string; auth: string }) {
    await this.rpc('save_push_subscription', { p_endpoint: sub.endpoint, p_p256dh: sub.p256dh, p_auth: sub.auth });
  }
  async deletePushSubscription(endpoint: string) {
    await this.rpc('delete_push_subscription', { p_endpoint: endpoint });
  }
  async adminResolveReport(id: string, action: 'dismiss' | 'pause') {
    await this.rpc('admin_resolve_report', { p_id: id, p_action: action });
  }

  /** Used by the unsubscribe page; works signed out. */
  async unsubscribe(token: string) {
    await this.rpc('unsubscribe_email', { p_token: token });
  }
}
