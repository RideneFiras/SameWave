import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { anonymous, base, cleanup, db, rpc, service, setup, teardown, user } from './helpers';

beforeAll(setup);
afterEach(cleanup);
afterAll(teardown);

const sub = (n: string) => ({
  p_endpoint: `https://push.example.test/send/${n}`,
  p_p256dh: 'B'.repeat(87),
  p_auth: 'a'.repeat(22),
});

it('stores push subscriptions per account and queues a push on a match', async () => {
  const a = await user(null);
  // Only signed-in listeners can register a browser, and input is validated.
  expect((await anonymous.rpc('save_push_subscription', sub('anon'))).error).toBeTruthy();
  expect(
    (await a.client.rpc('save_push_subscription', { ...sub('x'), p_endpoint: 'http://insecure' })).error?.message,
  ).toBe('invalid_input');
  await rpc(a, 'save_push_subscription', sub(a.id));
  const rows = await db.query('select user_id from public.push_subscriptions where endpoint=$1', [sub(a.id).p_endpoint]);
  expect(rows.rows[0].user_id).toBe(a.id);
  // Nobody can read subscriptions through the API.
  for (const client of [anonymous, a.client]) {
    const read = await client.from('push_subscriptions').select('*');
    expect(read.error || (read.data ?? []).length === 0).toBeTruthy();
  }

  // A strong match for `a` queues one push.
  await rpc(a, 'save_music', {
    p_artists: base.artists.map((name: string) => ({ name })),
    p_tracks: base.tracks.map(([title, artist]: string[]) => ({ title, artist })),
    p_genres: base.genres.map((name: string) => ({ name })),
    p_minutes: null,
  });
  await user(base);
  const queued = await db.query("select kind from public.push_outbox where user_id=$1", [a.id]);
  expect(queued.rows.map((r) => r.kind)).toContain('new_match');

  // Only the worker (service role) can claim; listeners cannot.
  expect((await a.client.rpc('claim_push', { p_batch: 10 })).error).toBeTruthy();
  const claimed = await rpc(service, 'claim_push', { p_batch: 50 });
  const mine = claimed.find((r: { subscriptions: { endpoint: string }[] }) =>
    r.subscriptions.some((s) => s.endpoint === sub(a.id).p_endpoint),
  );
  expect(mine.kind).toBe('new_match');
  // A gone endpoint is removed when the worker reports it.
  await rpc(service, 'complete_push', { p_id: mine.id, p_ok: true, p_gone: [sub(a.id).p_endpoint] });
  expect((await db.query('select 1 from public.push_subscriptions where endpoint=$1', [sub(a.id).p_endpoint])).rowCount).toBe(0);

  // Turning notifications off deletes the subscription; deleting the account removes everything.
  await rpc(a, 'save_push_subscription', sub(`${a.id}-2`));
  await rpc(a, 'delete_push_subscription', { p_endpoint: sub(`${a.id}-2`).p_endpoint });
  expect((await db.query('select 1 from public.push_subscriptions where user_id=$1', [a.id])).rowCount).toBe(0);
});
