import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { accept, cleanup, db, pair, rpc, send, setup, teardown, user } from './helpers';

beforeAll(setup);
afterEach(cleanup);
afterAll(teardown);

const theirsFor = async (listener: Parameters<typeof rpc>[0], matchId: string) =>
  (await rpc(listener, 'get_connections')).find((c: { matchId: string }) => c.matchId === matchId);

it('several socials, shared one platform at a time, and asks that reveal nothing', async () => {
  const a = await user();
  const b = await user();
  await rpc(b, 'save_contact', { p_platform: 'instagram', p_handle: 'b.insta' });
  await rpc(b, 'save_contact', { p_platform: 'snapchat', p_handle: 'b.snap' });
  await rpc(b, 'save_contact', { p_platform: 'instagram', p_handle: ' b.insta2 ' }); // update, not a duplicate
  const me = await rpc(b, 'get_me');
  expect(
    me.socials.map((s: { platform: string; handle: string }) => `${s.platform}:${s.handle}`).sort(),
  ).toEqual(['instagram:b.insta2', 'snapchat:b.snap']);

  // A platform you have not saved cannot be offered.
  const matchId = await pair(a, b);
  const requestId = await send(a, b, ['nickname']);
  expect(
    (
      await b.client.rpc('respond_request', {
        p_request_id: requestId,
        p_action: 'accept',
        p_fields: ['nickname', 'social:tiktok'],
      })
    ).error?.message,
  ).toBe('invalid_input');

  // Sharing only Snapchat reveals only Snapchat.
  await accept(b, requestId, ['nickname', 'social:snapchat']);
  let seen = await theirsFor(a, matchId);
  expect(seen.theirs.socials).toEqual([{ platform: 'snapchat', handle: 'b.snap' }]);
  expect(JSON.stringify(seen)).not.toContain('b.insta2');

  // Asking: one notification per platform, never a hint about whether they have it.
  await rpc(a, 'ask_social', { p_match_id: matchId, p_platform: 'instagram' });
  await rpc(a, 'ask_social', { p_match_id: matchId, p_platform: 'instagram' });
  await rpc(a, 'ask_social', { p_match_id: matchId, p_platform: 'tiktok' }); // b has no TikTok: same answer
  const notes = await db.query(
    "select count(*) n from public.notifications where user_id=$1 and kind='social_requested'",
    [b.id],
  );
  expect(Number(notes.rows[0].n)).toBe(2);
  seen = await theirsFor(a, matchId);
  expect(seen.myAsks.sort()).toEqual(['instagram', 'tiktok']);
  expect((await theirsFor(b, matchId)).asksToMe.sort()).toEqual(['instagram', 'tiktok']);
  expect(
    (await a.client.rpc('ask_social', { p_match_id: matchId, p_platform: 'myspace' })).error
      ?.message,
  ).toBe('invalid_input');

  // A stranger without an accepted connection cannot ask.
  const c = await user();
  const strangerMatch = await pair(a, c).catch(() => null);
  if (strangerMatch)
    expect(
      (await c.client.rpc('ask_social', { p_match_id: strangerMatch, p_platform: 'instagram' }))
        .error?.message,
    ).toBe('not_available');

  // b answers the ask; removing a platform stops it being shown.
  await rpc(b, 'update_sharing', {
    p_match_id: matchId,
    p_fields: ['nickname', 'social:snapchat', 'social:instagram'],
  });
  seen = await theirsFor(a, matchId);
  expect(seen.theirs.socials.map((s: { platform: string }) => s.platform).sort()).toEqual([
    'instagram',
    'snapchat',
  ]);
  await rpc(b, 'save_contact', { p_platform: 'instagram', p_handle: null });
  seen = await theirsFor(a, matchId);
  expect(seen.theirs.socials).toEqual([{ platform: 'snapchat', handle: 'b.snap' }]);
});
