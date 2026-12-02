import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';

export type Listener = { id: string; client: SupabaseClient };
export const db = new pg.Pool({
  connectionString:
    process.env.SUPABASE_DB_URL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  connectionTimeoutMillis: 3_000,
  max: 12,
});
const ids: string[] = [];
let admin: SupabaseClient;
let publishableKey: string;
export let anonymous: SupabaseClient;
export let service: SupabaseClient;
export const fixtures = JSON.parse(
  readFileSync(new URL('../fixtures/profiles.json', import.meta.url), 'utf8'),
);
export const normalization = JSON.parse(
  readFileSync(new URL('../fixtures/normalize.json', import.meta.url), 'utf8'),
);
export const matching = JSON.parse(
  readFileSync(new URL('../fixtures/matching.json', import.meta.url), 'utf8'),
);
export const base = fixtures.profiles.base;

export async function setup() {
  const dbUrl = new URL(
    process.env.SUPABASE_DB_URL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  );
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(dbUrl.hostname))
    throw new Error('Integration tests require a local database');
  // Fail explicitly on an unavailable stack. Never silently skip database tests.
  await db.query('select 1');
  let local: Record<string, string> = {};
  if (!process.env.SUPABASE_PUBLISHABLE_KEY || !process.env.SUPABASE_SECRET_KEY) {
    let output: string;
    try {
      output = execSync('npx supabase status -o env', {
        encoding: 'utf8',
        timeout: 60_000,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, DO_NOT_TRACK: '1' },
      });
    } catch {
      throw new Error(
        'Unable to read local Supabase status (CLI failed or timed out); key output withheld',
      );
    }
    local = Object.fromEntries(
      output.split(/\r?\n/).flatMap((line) => {
        const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
        return m ? [[m[1], m[2]]] : [];
      }),
    );
  }
  const url = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname))
    throw new Error('Integration tests require a local Supabase URL');
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || local.PUBLISHABLE_KEY || local.ANON_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY || local.SECRET_KEY || local.SERVICE_ROLE_KEY;
  if (!key || !secret)
    throw new Error('Local Supabase keys unavailable; run npx supabase status -o env');
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  publishableKey = key;
  anonymous = createClient(url, key, options);
  service = admin = createClient(url, secret, options);
}

export async function user(music: typeof base | null = base, alerts = false): Promise<Listener> {
  const email = `listener-${randomUUID()}@example.test`;
  const password = `Synthetic-${randomUUID()}!`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  ids.push(id);
  const url = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
  const client = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const signed = await client.auth.signInWithPassword({ email, password });
  if (signed.error) throw signed.error;
  const listener = { id, client };
  await rpc(listener, 'save_profile', {
    p_nickname: 'Synthetic listener',
    p_adult: true,
    p_discoverable: true,
    p_email_alerts: alerts,
  });
  if (music) await saveMusic(listener, music);
  return listener;
}

export async function rpc(
  listener: Listener | SupabaseClient,
  name: string,
  args: Record<string, unknown> = {},
) {
  const result = await ('client' in listener ? listener.client : listener).rpc(name, args);
  if (result.error) throw new Error(`${name}: ${result.error.message}`);
  return result.data;
}
export async function saveMusic(listener: Listener, music = base) {
  return rpc(listener, 'save_music', {
    p_artists: music.artists.map((name: string) => ({ name })),
    p_tracks: music.tracks.map(([title, artist]: string[]) => ({ title, artist })),
    p_genres: music.genres.map((name: string) => ({ name })),
    p_minutes: music.minutes,
  });
}
export async function pair(a: Listener, b: Listener) {
  const result = await db.query(
    'select id from public.matches where user_a=least($1::uuid,$2::uuid) and user_b=greatest($1::uuid,$2::uuid)',
    [a.id, b.id],
  );
  if (!result.rows[0]) throw new Error('Expected fixture match was not created');
  return result.rows[0].id as string;
}
export async function send(a: Listener, b: Listener, fields = ['nickname']) {
  const matchId = await pair(a, b);
  await rpc(a, 'send_request', { p_match_id: matchId, p_fields: fields });
  return (
    await db.query(
      "select id from public.connection_requests where match_id=$1 and status='pending'",
      [matchId],
    )
  ).rows[0].id as string;
}
export async function accept(b: Listener, requestId: string, fields = ['nickname']) {
  await rpc(b, 'respond_request', {
    p_request_id: requestId,
    p_action: 'accept',
    p_fields: fields,
  });
}
export async function config(key: string, value: unknown) {
  await db.query('update app_private.config set value=$2::jsonb where key=$1', [
    key,
    JSON.stringify(value),
  ]);
}
export async function cleanup() {
  // Only synthetic accounts created by this process are touched.
  if (admin)
    for (const id of ids.splice(0)) {
      const result = await admin.auth.admin.deleteUser(id);
      if (result.error && !/not found/i.test(result.error.message)) throw result.error;
    }
}
export async function teardown() {
  try {
    await cleanup();
  } finally {
    await db.end();
  }
}
