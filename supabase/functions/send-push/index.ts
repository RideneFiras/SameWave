import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import webpush from 'npm:web-push@3.6.7';

// Sends queued "you have a match" pushes. No recipient data or push-service response body is logged or returned.
const TEXT: Record<string, { title: string; body: string; url: string }> = {
  new_match: { title: 'You have a match on Samewave', body: 'Someone with your taste just joined. See what you share.', url: '/waiting' },
  request_received: { title: 'A listener wants to connect', body: 'Open Samewave to accept or decline.', url: '/requests' },
  request_accepted: { title: 'Your request was accepted', body: 'You are connected. See what they shared.', url: '/requests' },
  social_requested: { title: 'A connection asked for your social', body: 'Open Samewave to share it, or ignore it.', url: '/requests' },
};

Deno.serve(async (request: Request) => {
  const expected = Deno.env.get('CRON_SECRET');
  if (!expected || request.headers.get('x-cron-secret') !== expected) return new Response('Unauthorized', { status: 401 });
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secrets = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
  const key = Deno.env.get('SUPABASE_SECRET_KEY') || secrets.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  const pub = Deno.env.get('VAPID_PUBLIC_KEY');
  const priv = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT') || 'https://getsamewave.pages.dev';
  if (!key || !url || !pub || !priv) return new Response('Configuration missing', { status: 503 });
  webpush.setVapidDetails(subject, pub, priv);
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.rpc('claim_push', { p_batch: 50 });
  if (error) return new Response('Queue unavailable', { status: 503 });
  let sent = 0;
  for (const row of data || []) {
    const text = TEXT[row.kind];
    const gone: string[] = [];
    let ok = !text || row.subscriptions.length === 0; // nothing to send counts as done
    if (text) {
      for (const s of row.subscriptions) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ ...text, tag: `${row.kind}-${row.id}` }),
            { TTL: 60 * 60 * 24, urgency: 'normal' },
          );
          ok = true;
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) gone.push(s.endpoint);
        }
      }
      if (gone.length === row.subscriptions.length) ok = true; // every browser unsubscribed: drop it
    }
    const result = await client.rpc('complete_push', { p_id: row.id, p_ok: ok, p_gone: gone });
    if (!result.error && ok) sent++;
  }
  return Response.json({ processed: (data || []).length, sent });
});
