import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { anonymous, cleanup, db, pair, rpc, setup, teardown, user } from './helpers';

beforeAll(setup);
afterEach(cleanup);
afterAll(teardown);

const visit = (over: Record<string, unknown> = {}) => ({
  p_source: 'share',
  p_medium: 'story',
  p_campaign: 'match_card',
  p_device: 'phone',
  p_region: 'Europe/Paris',
  ...over,
});

it('counts visits as aggregates only and sanitises every field', async () => {
  const before = Number(
    (
      await db.query(
        "select coalesce(sum(visits),0) n from public.traffic_daily where day=current_date and source='share' and campaign='match_card' and device='phone' and region='Europe/Paris'",
      )
    ).rows[0].n,
  );
  await rpc(anonymous, 'track_visit', visit());
  await rpc(anonymous, 'track_visit', visit());
  const after = Number(
    (
      await db.query(
        "select coalesce(sum(visits),0) n from public.traffic_daily where day=current_date and source='share' and campaign='match_card' and device='phone' and region='Europe/Paris'",
      )
    ).rows[0].n,
  );
  expect(after - before).toBe(2);

  // Hostile input is folded into safe buckets instead of being stored.
  await rpc(
    anonymous,
    'track_visit',
    visit({
      p_source: '<script>alert(1)</script>',
      p_medium: null,
      p_campaign: 'x'.repeat(200),
      p_device: 'toaster',
      p_region: "'; drop table x; --",
    }),
  );
  const odd = await db.query(
    "select source, medium, campaign, device, region from public.traffic_daily where day=current_date and source='other' and campaign='other' and region='Unknown'",
  );
  expect(odd.rows[0]).toEqual({
    source: 'other',
    medium: '',
    campaign: 'other',
    device: 'desktop',
    region: 'Unknown',
  });
  const empty = await rpc(
    anonymous,
    'track_visit',
    visit({ p_source: '', p_medium: '', p_campaign: '' }),
  );
  expect(empty).toBeNull();
  const direct = await db.query(
    "select 1 from public.traffic_daily where day=current_date and source='direct' and campaign=''",
  );
  expect(direct.rowCount).toBeGreaterThan(0);

  // The table has no identifying columns and is not readable through the API.
  const columns = (
    await db.query(
      "select column_name from information_schema.columns where table_schema='public' and table_name='traffic_daily' order by ordinal_position",
    )
  ).rows.map((r) => r.column_name);
  expect(columns).toEqual(['day', 'source', 'medium', 'campaign', 'device', 'region', 'visits']);
  const listener = await user();
  for (const client of [anonymous, listener.client]) {
    const read = await client.from('traffic_daily').select('*');
    expect(read.error || (read.data ?? []).length === 0).toBeTruthy();
  }
});

it('lets only admins read the overview and act on reports', async () => {
  const a = await user();
  const b = await user();
  const matchId = await pair(a, b);
  await rpc(a, 'report_match', {
    p_match_id: matchId,
    p_reason: 'spam',
    p_details: 'Synthetic report',
  });

  for (const name of ['admin_overview', 'admin_reports']) {
    const args = name === 'admin_overview' ? { p_days: 30 } : {};
    expect((await anonymous.rpc(name, args)).error).toBeTruthy();
    expect((await a.client.rpc(name, args)).error?.message).toBe('not_allowed');
  }
  expect(
    (await a.client.rpc('admin_resolve_report', { p_id: randomUUID(), p_action: 'dismiss' })).error
      ?.message,
  ).toBe('not_allowed');
  // Metadata cannot grant admin rights.
  await b.client.auth.updateUser({ data: { admin: true, isAdmin: true } });
  expect((await b.client.rpc('admin_overview', { p_days: 7 })).error?.message).toBe('not_allowed');

  await db.query('insert into app_private.admins(user_id) values($1)', [a.id]);
  await rpc(anonymous, 'track_visit', visit());
  const overview = await rpc(a, 'admin_overview', { p_days: 400 });
  expect(overview.days).toBe(365);
  expect(overview.daily).toHaveLength(365);
  expect(overview.totals.visits).toBeGreaterThan(0);
  expect(overview.totals.accounts).toBeGreaterThanOrEqual(2);
  expect(overview.totals.openReports).toBeGreaterThanOrEqual(1);
  expect(overview.sources.some((s: { name: string }) => s.name === 'share')).toBe(true);
  expect(overview.regions.some((r: { name: string }) => r.name === 'Europe/Paris')).toBe(true);
  const text = JSON.stringify(overview);
  for (const secret of [a.id, b.id, '@example.test']) expect(text).not.toContain(secret);

  const reports = await rpc(a, 'admin_reports');
  const mine = reports.find((r: { details: string }) => r.details === 'Synthetic report');
  expect(mine.reason).toBe('spam');
  expect(mine.reportedRef).toMatch(/^[0-9a-f]{6}$/);
  expect(JSON.stringify(reports)).not.toContain(b.id);
  expect(
    (await a.client.rpc('admin_resolve_report', { p_id: mine.id, p_action: 'ban' })).error?.message,
  ).toBe('invalid_input');

  await rpc(a, 'admin_resolve_report', { p_id: mine.id, p_action: 'pause' });
  const status = await db.query('select status from public.reports where id=$1', [mine.id]);
  expect(status.rows[0].status).toBe('closed');
  const profile = await db.query('select discoverable from public.profiles where user_id=$1', [
    b.id,
  ]);
  expect(profile.rows[0].discoverable).toBe(false);
  expect(
    (await a.client.rpc('admin_resolve_report', { p_id: mine.id, p_action: 'dismiss' })).error
      ?.message,
  ).toBe('not_available');
  await db.query('delete from app_private.admins where user_id=$1', [a.id]);
});
