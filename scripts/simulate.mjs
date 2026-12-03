// Matching simulation against the LOCAL Supabase stack only.
// Usage: node scripts/simulate.mjs [--users 300] [--seed 7] [--keep]
// Creates synthetic listeners through the real API (sign-up, profile, list), lets the real SQL matcher run,
// then reports coverage, score spread, speed and correctness checks. Deletes everything it created unless --keep.
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const N = Number(arg('--users', 300));
const KEEP = process.argv.includes('--keep');
let seed = Number(arg('--seed', 7));
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const zipf = (n, s = 1.1) => {
  // Popular items are picked far more often, like real listening.
  const weights = Array.from({ length: n }, (_, i) => 1 / (i + 1) ** s);
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < n; i++) if ((r -= weights[i]) <= 0) return i;
  return n - 1;
};

// ---- local-only guard ----
const URL_ = 'http://127.0.0.1:54321';
const db = new pg.Pool({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres', max: 4 });
const env = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8' })
    .split(/\r?\n/)
    .flatMap((l) => (l.match(/^([A-Z_]+)="?(.*?)"?$/) ? [[RegExp.$1, RegExp.$2]] : [])),
);
const PUB = env.PUBLISHABLE_KEY || env.ANON_KEY;
const SECRET = env.SECRET_KEY || env.SERVICE_ROLE_KEY;
if (!PUB || !SECRET) throw new Error('Local Supabase is not running');
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, SECRET, opts);

// ---- synthetic music world: genre scenes, Zipf-popular artists, each with songs ----
const SCENES = {
  pop: ['pop', 'dance pop', 'electropop', 'synth-pop', 'teen pop'],
  hiphop: ['hip hop', 'rap', 'trap', 'melodic rap', 'drill'],
  indie: ['indie rock', 'indie pop', 'dream pop', 'bedroom pop', 'shoegaze'],
  latin: ['reggaeton', 'latin pop', 'urbano latino', 'trap latino', 'bachata'],
  kpop: ['k-pop', 'k-pop girl group', 'k-pop boy group', 'k-r&b', 'korean pop'],
  rock: ['alternative rock', 'rock', 'pop punk', 'post-grunge', 'emo'],
  electronic: ['house', 'techno', 'edm', 'drum and bass', 'deep house'],
  rnb: ['r&b', 'neo soul', 'alternative r&b', 'soul', 'contemporary r&b'],
};
const SYL = ['ra', 'lo', 'mi', 'ke', 'su', 'van', 'tor', 'el', 'na', 'cor', 'bel', 'dri', 'mo', 'zen', 'ka', 'li', 'po', 'shi'];
const word = () => {
  const n = 2 + Math.floor(rand() * 2);
  let w = '';
  for (let i = 0; i < n; i++) w += SYL[Math.floor(rand() * SYL.length)];
  return w[0].toUpperCase() + w.slice(1);
};
const world = {};
for (const scene of Object.keys(SCENES)) {
  world[scene] = Array.from({ length: 60 }, () => {
    const name = rand() < 0.3 ? `The ${word()}s` : `${word()} ${word()}`;
    return { name, songs: Array.from({ length: 12 }, () => `${word()} ${word().toLowerCase()}`) };
  });
}
// A handful of global superstars everyone across scenes may list.
const STARS = Array.from({ length: 8 }, () => ({ name: `${word()} ${word()}`, songs: Array.from({ length: 12 }, () => word()) }));

// Real-world input noise the normaliser must absorb.
const noisy = (s) => {
  const r = rand();
  if (r < 0.1) return s.toUpperCase();
  if (r < 0.18) return s.toLowerCase();
  if (r < 0.22) return `  ${s} `;
  if (r < 0.25) return s.replace(/ /, '');
  return s;
};

function listener() {
  const scenes = Object.keys(SCENES);
  const main = scenes[Math.floor(rand() * scenes.length)];
  const second = rand() < 0.4 ? scenes[Math.floor(rand() * scenes.length)] : null;
  const picked = new Map();
  while (picked.size < 5) {
    let a;
    if (rand() < 0.15) a = STARS[zipf(STARS.length)];
    else {
      const scene = second && rand() < 0.35 ? second : main;
      a = world[scene][zipf(world[scene].length)];
    }
    picked.set(a.name, a);
  }
  const artists = [...picked.values()];
  const tracks = [];
  const used = new Set();
  while (tracks.length < 5) {
    const a = artists[zipf(artists.length, 0.8)];
    const t = a.songs[zipf(a.songs.length)];
    if (used.has(a.name + t)) continue;
    used.add(a.name + t);
    tracks.push({ title: rand() < 0.08 ? `${t} (feat. ${word()})` : noisy(t), artist: noisy(a.name) });
  }
  const genres = [...new Set([...SCENES[main].slice(0, 3 + Math.floor(rand() * 2)), ...(second ? [SCENES[second][0]] : [])])].slice(0, 5);
  return { main, artists: artists.map((a) => ({ name: noisy(a.name) })), tracks, genres: genres.map((name) => ({ name })) };
}

// ---- helpers ----
const created = [];
async function signUp(music, label = 'Sim') {
  const email = `sim-${randomUUID()}@example.test`;
  const password = `Sim-${randomUUID()}!`;
  const c = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (c.error) throw c.error;
  created.push(c.data.user.id);
  const client = createClient(URL_, PUB, opts);
  const s = await client.auth.signInWithPassword({ email, password });
  if (s.error) throw s.error;
  const call = async (fn, args) => {
    const r = await client.rpc(fn, args);
    if (r.error) throw new Error(`${fn}: ${r.error.message}`);
    return r.data;
  };
  await call('save_profile', { p_nickname: `${label}${created.length}`.slice(0, 24), p_adult: true, p_discoverable: true, p_email_alerts: false });
  const t0 = performance.now();
  await call('save_music', { p_artists: music.artists, p_tracks: music.tracks, p_genres: music.genres, p_minutes: null });
  const ms = performance.now() - t0;
  return { id: c.data.user.id, client, call, ms, music };
}
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const quant = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};

// ---- run ----
const report = [];
const log = (...l) => {
  console.log(...l);
  report.push(l.join(' '));
};
try {
  const thresholds = Object.fromEntries((await db.query("select key, value from app_private.config")).rows.map((r) => [r.key, r.value]));
  log(`Local simulation: ${N} synthetic listeners, seed ${arg('--seed', 7)}, thresholds show ${thresholds.dashboard_threshold} / alert ${thresholds.alert_threshold}`);

  // 1. Correctness probes
  const base = listener();
  const twinA = await signUp(base, 'Probe');
  const variant = {
    artists: base.artists.map((a) => ({ name: a.name.toUpperCase().replace(/ /g, '  ') })),
    tracks: base.tracks.map((t) => ({ title: `${t.title} (feat. Someone)`, artist: ` ${t.artist.toLowerCase()} ` })),
    genres: base.genres,
  };
  const twinB = await signUp(variant, 'Probe');
  const stranger = await signUp(
    { artists: Array.from({ length: 5 }, () => ({ name: `Nobody ${word()}` })), tracks: Array.from({ length: 5 }, () => ({ title: word(), artist: `Nobody ${word()}` })), genres: [{ name: 'polka' }, { name: 'yodel' }, { name: 'sea shanty' }] },
    'Probe',
  );
  const twinMatches = await twinB.call('get_matches', {});
  const twinScore = twinMatches.find(() => true)?.score;
  log(`Probe identical lists typed differently (caps, spaces, feat.): score ${twinScore ?? 'NO MATCH'} (expect 100)`);
  log(`Probe stranger with nothing in common: ${(await stranger.call('get_matches', {})).length} matches (expect 0)`);

  // 2. Population
  const people = [];
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    people.push(await signUp(listener()));
    if ((i + 1) % 50 === 0) console.log(`  ${i + 1}/${N} signed up`);
  }
  const signupSecs = ((performance.now() - t0) / 1000).toFixed(0);
  const queued = Number((await db.query('select count(*) from app_private.match_jobs')).rows[0].count);
  const cronStart = performance.now();
  let rounds = 0;
  while (Number((await db.query('select count(*) from app_private.match_jobs')).rows[0].count) > 0 && rounds < 500) {
    await db.query('select app_private.process_match_jobs()');
    rounds++;
  }
  const cronSecs = ((performance.now() - cronStart) / 1000).toFixed(1);
  log(`Sign-ups: ${N} in ${signupSecs}s. Saving a list (incl. its own matching) took median ${quant(people.map((p) => p.ms), 0.5).toFixed(0)} ms, p95 ${quant(people.map((p) => p.ms), 0.95).toFixed(0)} ms`);
  log(`Background queue after sign-ups: ${queued} jobs, drained in ${rounds} cron rounds (${cronSecs}s). Production cron runs one round every 5 minutes.`);

  // 3. What each person sees
  const seen = [];
  for (const p of people) seen.push(await p.call('get_matches', {}));
  const counts = seen.map((m) => m.length);
  const best = seen.map((m) => (m.length ? Math.max(...m.map((x) => x.score)) : 0));
  const all = seen.flat().map((m) => m.score);
  const withMatch = counts.filter((c) => c > 0).length;
  log(`Coverage: ${withMatch}/${N} (${pct(withMatch, N)}) have at least one visible match (score >= ${thresholds.dashboard_threshold})`);
  log(`Strong matches: ${best.filter((b) => b >= Number(thresholds.alert_threshold)).length}/${N} (${pct(best.filter((b) => b >= Number(thresholds.alert_threshold)).length, N)}) have one at ${thresholds.alert_threshold}+`);
  log(`Matches per person: median ${quant(counts, 0.5)}, p90 ${quant(counts, 0.9)}, max ${Math.max(...counts)}`);
  log(`Score spread of visible matches: min ${Math.min(...all)}, median ${quant(all, 0.5)}, p90 ${quant(all, 0.9)}, max ${Math.max(...all)} (n=${all.length})`);

  // Why people without a match have none: overlap they actually have with someone.
  const keyset = (m) => new Set([...m.artists.map((a) => 'a:' + a.name.toLowerCase().replace(/\s/g, '')), ...m.tracks.map((t) => 't:' + t.title.toLowerCase().replace(/\s|\(feat.*\)/g, '') + '|' + t.artist.toLowerCase().replace(/\s/g, ''))]);
  const keys = people.map((p) => keyset(p.music));
  const bestOverlap = people.map((_, i) => Math.max(0, ...people.map((__, j) => (i === j ? 0 : [...keys[i]].filter((k) => keys[j].has(k)).length))));
  const lonely = people.map((_, i) => i).filter((i) => counts[i] === 0);
  const hist = [0, 1, 2, 3, 4, 5].map((n) => lonely.filter((i) => Math.min(bestOverlap[i], 5) === n).length);
  log(`People with no match, by the most artists+songs they share with anyone: 0 shared: ${hist[0]}, 1: ${hist[1]}, 2: ${hist[2]}, 3+: ${hist[3] + hist[4] + hist[5]}`);
  const sameScene = people.map((p, i) => people.filter((q, j) => j !== i && q.music.main === p.music.main).length);
  log(`(Each person has on average ${Math.round(sameScene.reduce((a, b) => a + b, 0) / N)} others in the same main scene.)`);

  // 4. Privacy and the connection flow on a real pair
  const pi = people.findIndex((p, i) => counts[i] > 0);
  if (pi > -1) {
    const a = people[pi];
    const match = seen[pi][0];
    const raw = JSON.stringify(match);
    const leaks = ['user_a', 'user_b', '@example.test', ...created.filter((id) => id !== a.id)].filter((s) => raw.includes(s));
    log(`Privacy: match payload contains other user's id/email: ${leaks.length ? 'YES ' + leaks.length : 'no'}`);
    await a.call('send_request', { p_match_id: match.matchId, p_fields: ['nickname'] });
    const otherRow = (await db.query('select case when user_a=$1 then user_b else user_a end as other from public.matches where id=$2', [a.id, match.matchId])).rows[0];
    const b = people.find((p) => p.id === otherRow.other) ?? [twinA, twinB].find((p) => p.id === otherRow.other);
    if (b) {
      const reqs = await b.client.from('connection_requests').select('id').eq('match_id', match.matchId);
      const reqId = reqs.data?.[0]?.id ?? (await db.query("select id from public.connection_requests where match_id=$1 and status='pending'", [match.matchId])).rows[0].id;
      const before = JSON.stringify(await b.call('get_matches', {}));
      log(`Before acceptance, recipient sees sender nickname: ${before.includes(a.music.artists[0].name) && before.includes('Sim') ? 'check manually' : 'no'}`);
      await b.call('respond_request', { p_request_id: reqId, p_action: 'accept', p_fields: ['nickname'] });
      const conns = await a.call('get_connections', {});
      log(`Request -> accept: sender now has ${conns.length} connection(s); nickname revealed: ${JSON.stringify(conns).includes('Sim') ? 'yes' : 'no'}`);
    }
  }
} catch (e) {
  log('FAILED:', e.message);
  process.exitCode = 1;
} finally {
  if (!KEEP) {
    for (const id of created) await admin.auth.admin.deleteUser(id).catch(() => undefined);
    console.log(`Cleaned up ${created.length} synthetic accounts.`);
  }
  await db.end();
}
