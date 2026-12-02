import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

// No recipient data or provider response body is logged or returned.
Deno.serve(async (request: Request) => {
  const expected = Deno.env.get('CRON_SECRET');
  if (!expected || request.headers.get('x-cron-secret') !== expected) {
    return new Response('Unauthorized', { status: 401 });
  }
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secrets = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
  const key =
    Deno.env.get('SUPABASE_SECRET_KEY') ||
    secrets.default ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  const appUrl = Deno.env.get('APP_URL');
  if (!key || !url || !appUrl) return new Response('Configuration missing', { status: 503 });
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('EMAIL_FROM');
  const capture = !apiKey || !from;
  const { data, error } = await client.rpc('claim_outbox', { p_batch: 20 });
  if (error) return new Response('Queue unavailable', { status: 503 });
  let completed = 0;
  for (const row of data || []) {
    let ok = capture;
    if (!capture) {
      const base = appUrl.replace(/\/$/, '');
      const lead =
        row.kind === 'new_match'
          ? 'A listener with similar taste has joined.'
          : 'There is an update on one of your connection requests.';
      const text = `${lead}

Sign in to see it: ${base}/waiting

You get this because you turned on email alerts. Turn them off: ${base}/unsubscribe?token=${encodeURIComponent(row.unsubscribeToken)}

Samewave is an independent project, not affiliated with Spotify.`;
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': row.dedupeKey,
          },
          body: JSON.stringify({ from, to: [row.email], subject: 'An update from Samewave', text }),
          signal: AbortSignal.timeout(15_000),
        });
        ok = response.ok;
        await response.body?.cancel();
      } catch {
        ok = false;
      }
    }
    const result = await client.rpc('complete_outbox', {
      p_id: row.id,
      p_ok: ok,
      p_error: capture ? 'captured' : ok ? null : 'delivery_failed',
    });
    if (!result.error) completed++;
  }
  return Response.json({ completed, capture });
});
