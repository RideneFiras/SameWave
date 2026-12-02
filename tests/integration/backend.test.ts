import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  accept,
  anonymous,
  base,
  cleanup,
  config,
  db,
  fixtures,
  matching,
  normalization,
  pair,
  rpc,
  saveMusic,
  send,
  service,
  setup,
  teardown,
  user,
} from './helpers';

beforeAll(setup);
afterEach(cleanup);
afterAll(teardown);

const fields = ['nickname'];
const tables = [
  'profiles',
  'music_items',
  'listening_stats',
  'consent_events',
  'notification_preferences',
  'private_contacts',
  'matches',
  'connection_requests',
  'sharing_grants',
  'blocks',
  'reports',
  'entitlements',
  'credit_ledger',
  'notifications',
  'notification_outbox',
  'funnel_daily',
];
const ownTables = [
  'profiles',
  'music_items',
  'listening_stats',
  'notification_preferences',
  'private_contacts',
  'entitlements',
];

it('default-denies anonymous and cross-user table access, and all direct writes', async () => {
  const a = await user(),
    b = await user();
  for (const table of tables) {
    const anon = await anonymous.from(table).select('*');
    expect(anon.error, `anonymous read ${table}`).toBeTruthy();
    const selected = table === 'notification_preferences' ? 'user_id,email_alerts,created_at' : '*';
    const read = ownTables.includes(table)
      ? await a.client.from(table).select(selected).eq('user_id', b.id)
      : await a.client.from(table).select('*');
    if (ownTables.includes(table)) {
      expect(read.error).toBeNull();
      expect(read.data).toEqual([]);
    } else expect(read.error, `cross-user read ${table}`).toBeTruthy();
    for (const client of [anonymous, a.client]) {
      expect((await client.from(table).insert({})).error, `insert ${table}`).toBeTruthy();
      expect(
        (
          await client
            .from(table)
            .update({ created_at: new Date().toISOString() })
            .gte('created_at', '2000-01-01')
        ).error,
        `update ${table}`,
      ).toBeTruthy();
      expect(
        (await client.from(table).delete().gte('created_at', '2000-01-01')).error,
        `delete ${table}`,
      ).toBeTruthy();
    }
  }
  expect(
    (await a.client.from('notification_preferences').select('unsubscribe_token')).error,
  ).toBeTruthy();
  const policy = await db.query(
    "select relname,relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app_private') and c.relkind='r'",
  );
  expect(policy.rows.every((r) => r.relrowsecurity)).toBe(true);
  const helperAcl = await db.query(
    "select has_function_privilege('authenticated','app_private.compute_match(uuid,uuid)','execute') allowed",
  );
  expect(helperAcl.rows[0].allowed).toBe(false);
});

it('authorizes RPCs with real JWTs, rejects arbitrary handles and service RPCs', async () => {
  const a = await user(),
    b = await user(),
    outsider = await user(null);
  const id = await pair(a, b);
  const forbidden: [string, Record<string, unknown>][] = [
    ['get_me', {}],
    ['get_matches', {}],
    ['get_connections', {}],
    ['get_notifications', {}],
    ['export_my_data', {}],
    ['delete_my_account', {}],
    ['admin_funnel', {}],
    [
      'save_profile',
      { p_nickname: 'Name', p_adult: true, p_discoverable: true, p_email_alerts: false },
    ],
    ['save_music', { p_artists: [], p_tracks: [], p_genres: [], p_minutes: null }],
    ['save_contact', { p_platform: null, p_handle: null }],
    ['set_discoverable', { p_value: true }],
    ['set_email_alerts', { p_value: true }],
    ['send_request', { p_match_id: id, p_fields: fields }],
    ['respond_request', { p_request_id: randomUUID(), p_action: 'accept', p_fields: fields }],
    ['cancel_request', { p_request_id: randomUUID() }],
    ['update_sharing', { p_match_id: id, p_fields: fields }],
    ['block_match', { p_match_id: id }],
    ['report_match', { p_match_id: id, p_reason: 'other', p_details: '' }],
    ['mark_notifications_read', { p_ids: [] }],
  ];
  for (const [name, args] of forbidden)
    expect((await anonymous.rpc(name, args)).error, name).toBeTruthy();
  for (const name of ['send_request', 'block_match', 'update_sharing']) {
    expect(
      (
        await outsider.client.rpc(name, {
          p_match_id: id,
          ...(name === 'block_match' ? {} : { p_fields: fields }),
        })
      ).error?.message,
    ).toBe('not_available');
  }
  expect((await a.client.rpc('admin_funnel')).error?.message).toBe('not_allowed');
  for (const client of [anonymous, a.client]) {
    expect((await client.rpc('claim_outbox', { p_batch: 20 })).error).toBeTruthy();
    expect(
      (await client.rpc('complete_outbox', { p_id: randomUUID(), p_ok: true, p_error: null }))
        .error,
    ).toBeTruthy();
  }
  await rpc(anonymous, 'track_event', { p_event: 'visit' });
  expect((await anonymous.rpc('track_event', { p_event: 'signup' })).error?.message).toBe(
    'invalid_input',
  );
  await rpc(anonymous, 'unsubscribe_email', { p_token: randomUUID() });
});

it('matches every normalization fixture exactly', async () => {
  for (const name of ['normalizeText', 'compareKey', 'stripFeaturing', 'primaryArtist'] as const) {
    const fn = {
      normalizeText: 'normalize_text',
      compareKey: 'compare_key',
      stripFeaturing: 'strip_featuring',
      primaryArtist: 'primary_artist',
    }[name];
    for (const fixture of normalization[name]) {
      const result = await db.query(`select app_private.${fn}($1) value`, [fixture.input]);
      expect(result.rows[0].value, `${fn} ${fixture.input}`).toBe(fixture.expected);
    }
  }
  for (const fixture of normalization.trackKey) {
    expect(
      (await db.query('select app_private.track_key($1,$2) value', [fixture.title, fixture.artist]))
        .rows[0].value,
    ).toBe(fixture.expected);
  }
});

it('matches every scoring fixture including reverse spelling, order, depths and caps', async () => {
  const listeners: Record<string, Awaited<ReturnType<typeof user>>> = {};
  for (const [name, music] of Object.entries(fixtures.profiles))
    listeners[name] = await user(music);
  for (const fixture of matching) {
    const result = await db.query('select app_private.compute_match($1,$2) value', [
      listeners[fixture.a]!.id,
      listeners[fixture.b]!.id,
    ]);
    expect(result.rows[0].value, `${fixture.a}/${fixture.b}`).toEqual(fixture.expected);
  }
});

it('reveals only accepted grant fields live; revocation removes them immediately and never shares minutes', async () => {
  const a = await user(),
    b = await user();
  await rpc(a, 'save_contact', { p_platform: 'other', p_handle: 'synthetic-handle' });
  const matchId = await pair(a, b);
  const requestId = await send(a, b, ['nickname', 'social', 'top_lists']);
  expect(await rpc(b, 'get_connections')).toEqual([]);
  expect(JSON.stringify(await rpc(b, 'get_matches'))).not.toContain('synthetic-handle');
  await accept(b, requestId);
  let connection = (await rpc(b, 'get_connections')).find(
    (c: { matchId: string }) => c.matchId === matchId,
  );
  expect(connection.theirs.nickname).toBe('Synthetic listener');
  expect(connection.theirs.social.handle).toBe('synthetic-handle');
  expect(connection.theirs.topLists.minutes).toBeNull();
  await rpc(a, 'save_contact', { p_platform: 'other', p_handle: 'changed-handle' });
  expect((await rpc(b, 'get_connections'))[0].theirs.social.handle).toBe('changed-handle');
  await rpc(a, 'update_sharing', { p_match_id: matchId, p_fields: [] });
  connection = (await rpc(b, 'get_connections'))[0];
  expect(connection.theirs).toEqual({});
  expect((await rpc(a, 'get_me')).entitlement.consumed).toBe(1);
  expect(
    (
      await b.client.rpc('respond_request', {
        p_request_id: requestId,
        p_action: 'accept',
        p_fields: fields,
      })
    ).error?.message,
  ).toBe('not_available');
});

it('blocks accepted and pending pairs, revokes grants and releases only reservations', async () => {
  const a = await user(),
    b = await user(),
    c = await user();
  await accept(b, await send(a, b));
  await send(a, c);
  await rpc(b, 'block_match', { p_match_id: await pair(a, b) });
  expect(await rpc(b, 'get_connections')).toEqual([]);
  expect(await rpc(a, 'get_connections')).toEqual([]);
  await rpc(c, 'block_match', { p_match_id: await pair(a, c) });
  const me = await rpc(a, 'get_me');
  expect(me.entitlement.consumed).toBe(1);
  expect(me.entitlement.reserved).toBe(0);
  expect(
    (await a.client.rpc('send_request', { p_match_id: await pair(a, c), p_fields: fields })).error
      ?.message,
  ).toBe('not_available');
});

it('rejects simultaneous duplicate and reverse requests with one reservation', async () => {
  const a = await user(),
    b = await user();
  const id = await pair(a, b);
  const results = await Promise.all(
    [a.client, a.client, b.client].map((c) =>
      c.rpc('send_request', { p_match_id: id, p_fields: fields }),
    ),
  );
  expect(results.filter((r) => !r.error)).toHaveLength(1);
  expect(results.filter((r) => r.error).map((r) => r.error?.message)).toEqual([
    'not_available',
    'not_available',
  ]);
  const ledger = await db.query(
    "select count(*)::int n from public.credit_ledger l join public.connection_requests r on r.id=l.request_id where r.match_id=$1 and l.kind='reserve'",
    [id],
  );
  expect(ledger.rows[0].n).toBe(1);
});

it('serializes concurrent sends at the last credit and concurrent accepts without overspending', async () => {
  const a = await user(),
    b = await user(),
    c = await user();
  await db.query('update public.entitlements set free_limit=1 where user_id=$1', [a.id]);
  const results = await Promise.all(
    [b, c].map(async (other) =>
      a.client.rpc('send_request', { p_match_id: await pair(a, other), p_fields: fields }),
    ),
  );
  expect(results.filter((r) => !r.error)).toHaveLength(1);
  expect(results.find((r) => r.error)?.error?.message).toBe('quota_exhausted');
  let me = await rpc(a, 'get_me');
  expect(me.entitlement.reserved).toBe(1);
  const r = (
    await db.query(
      "select * from public.connection_requests where sender=$1 and status='pending'",
      [a.id],
    )
  ).rows[0];
  const recipient = r.recipient === b.id ? b : c;
  const accepts = await Promise.all(
    [1, 2].map(() =>
      recipient.client.rpc('respond_request', {
        p_request_id: r.id,
        p_action: 'accept',
        p_fields: fields,
      }),
    ),
  );
  expect(accepts.filter((r) => !r.error)).toHaveLength(1);
  me = await rpc(a, 'get_me');
  expect(me.entitlement.consumed).toBe(1);
  expect(me.entitlement.reserved).toBe(0);
  expect(
    (
      await db.query(
        "select count(*)::int n from public.credit_ledger where request_id=$1 and kind='consume'",
        [r.id],
      )
    ).rows[0].n,
  ).toBe(1);
});

it('parallel accepts of distinct reservations obey a reduced sender quota', async () => {
  const a = await user(),
    b = await user(),
    c = await user();
  const one = await send(a, b),
    two = await send(a, c);
  await db.query('update public.entitlements set free_limit=1 where user_id=$1', [a.id]);
  const results = await Promise.all(
    [b, c].map((who, index) =>
      who.client.rpc('respond_request', {
        p_request_id: [one, two][index],
        p_action: 'accept',
        p_fields: fields,
      }),
    ),
  );
  expect(results.every((r) => r.error?.message === 'quota_exhausted')).toBe(true);
  expect((await rpc(a, 'get_me')).entitlement.consumed).toBe(0);
  await rpc(a, 'cancel_request', { p_request_id: two });
  await accept(b, one);
  expect((await rpc(a, 'get_me')).entitlement.consumed).toBe(1);
});

it('expires overdue requests once and releases credit on decline and cancellation', async () => {
  const a = await user(),
    b = await user();
  const expired = await send(a, b);
  await db.query(
    "update public.connection_requests set expires_at=now()-interval '1 minute' where id=$1",
    [expired],
  );
  await rpc(a, 'get_matches');
  await rpc(a, 'get_matches');
  expect((await rpc(a, 'get_me')).entitlement.reserved).toBe(0);
  expect(
    (
      await db.query(
        "select count(*)::int n from public.credit_ledger where request_id=$1 and kind='release'",
        [expired],
      )
    ).rows[0].n,
  ).toBe(1);
  expect(
    (
      await db.query(
        'select count(*)::int n from public.notifications where user_id=$1 and dedupe_key=$2',
        [a.id, `expired:${expired}`],
      )
    ).rows[0].n,
  ).toBe(1);
  const declined = await send(a, b);
  await rpc(b, 'respond_request', { p_request_id: declined, p_action: 'decline', p_fields: [] });
  const cancelled = await send(a, b);
  await rpc(a, 'cancel_request', { p_request_id: cancelled });
  expect((await rpc(a, 'get_me')).entitlement).toMatchObject({ consumed: 0, reserved: 0 });
});

it('pauses discovery for matches, requests, acceptance and queued alerts', async () => {
  const a = await user(),
    b = await user();
  const id = await pair(a, b);
  const pending = await send(a, b);
  await rpc(b, 'set_discoverable', { p_value: false });
  expect(await rpc(a, 'get_matches')).toEqual([]);
  expect(
    (await a.client.rpc('send_request', { p_match_id: id, p_fields: fields })).error?.message,
  ).toBe('not_available');
  expect(
    (
      await b.client.rpc('respond_request', {
        p_request_id: pending,
        p_action: 'accept',
        p_fields: fields,
      })
    ).error?.message,
  ).toBe('not_available');
  await rpc(b, 'set_discoverable', { p_value: true });
  await accept(b, pending);
  await rpc(b, 'set_discoverable', { p_value: false });
  expect((await rpc(a, 'get_connections'))[0].theirs.nickname).toBe('Synthetic listener');
});

it('deduplicates alert notifications and outbox on repeated saves; unsubscribes privately', async () => {
  const a = await user(base, true),
    b = await user(base, true);
  const id = await pair(a, b);
  await saveMusic(a);
  await saveMusic(b);
  const n = await db.query(
    "select count(*)::int n from public.notifications where match_id=$1 and kind='new_match'",
    [id],
  );
  expect(n.rows[0].n).toBe(2);
  const out = await db.query(
    "select * from public.notification_outbox where user_id=any($1::uuid[]) and kind='new_match'",
    [[a.id, b.id]],
  );
  expect(out.rows).toHaveLength(2);
  expect(out.rows.every((r) => JSON.stringify(r.payload) === '{}')).toBe(true);
  const token = (
    await db.query(
      'select unsubscribe_token from public.notification_preferences where user_id=$1',
      [a.id],
    )
  ).rows[0].unsubscribe_token;
  await rpc(anonymous, 'unsubscribe_email', { p_token: token });
  expect((await rpc(a, 'get_me')).profile.emailAlerts).toBe(false);
  const notifications = await rpc(a, 'get_notifications');
  await rpc(b, 'mark_notifications_read', {
    p_ids: notifications.map((n: { id: string; readAt: string | null }) => n.id),
  });
  expect(
    (await rpc(a, 'get_notifications')).every(
      (n: { id: string; readAt: string | null }) => n.readAt === null,
    ),
  ).toBe(true);
  await rpc(a, 'mark_notifications_read', {
    p_ids: notifications.map((n: { id: string; readAt: string | null }) => n.id),
  });
  expect(
    (await rpc(a, 'get_notifications')).every(
      (n: { id: string; readAt: string | null }) => n.readAt !== null,
    ),
  ).toBe(true);
});

it('claims outbox once, retries with backoff, captures without delivery and skips opt-outs', async () => {
  const a = await user(base, true),
    b = await user(base, true);
  // Lock unrelated queue rows so this test cannot deliver or mutate another local user's jobs.
  const guard = await db.connect();
  await guard.query('begin');
  await guard.query(
    'select id from public.notification_outbox where user_id<>all($1::uuid[]) for update',
    [[a.id, b.id]],
  );
  try {
    const rows = await rpc(service, 'claim_outbox', { p_batch: 100 });
    expect(rows).toHaveLength(2);
    expect(rows.every((r: { email: string }) => r.email.endsWith('@example.test'))).toBe(true);
    expect(await rpc(service, 'claim_outbox', { p_batch: 20 })).toEqual([]);
    const first = rows[0];
    await rpc(service, 'complete_outbox', {
      p_id: first.id,
      p_ok: false,
      p_error: 'Do not retain address@example.test',
    });
    let row = (await db.query('select * from public.notification_outbox where id=$1', [first.id]))
      .rows[0];
    expect(row.status).toBe('pending');
    expect(row.last_error).toBe('delivery_failed');
    expect(new Date(row.next_attempt_at).getTime() - Date.now()).toBeGreaterThan(9 * 60_000);
    for (let attempt = 2; attempt <= 5; attempt++) {
      await db.query(
        "update public.notification_outbox set next_attempt_at=now()-interval '1 second' where id=$1",
        [first.id],
      );
      expect(await rpc(service, 'claim_outbox', { p_batch: 20 })).toHaveLength(1);
      await rpc(service, 'complete_outbox', { p_id: first.id, p_ok: false, p_error: 'test' });
    }
    row = (await db.query('select * from public.notification_outbox where id=$1', [first.id]))
      .rows[0];
    expect(row.status).toBe('failed');
    expect(row.attempts).toBe(5);
    await rpc(service, 'complete_outbox', { p_id: rows[1].id, p_ok: true, p_error: 'captured' });
    await rpc(service, 'complete_outbox', { p_id: rows[1].id, p_ok: false, p_error: 'replayed' });
    expect(
      (
        await db.query('select status,last_error from public.notification_outbox where id=$1', [
          rows[1].id,
        ])
      ).rows[0],
    ).toEqual({ status: 'sent', last_error: 'captured' });
    await db.query(
      "insert into public.notification_outbox(user_id,kind,dedupe_key) values($1,'new_match',$2)",
      [a.id, randomUUID()],
    );
    await rpc(a, 'set_email_alerts', { p_value: false });
    expect(await rpc(service, 'claim_outbox', { p_batch: 20 })).toEqual([]);
    expect(
      (
        await db.query(
          "select count(*)::int n from public.notification_outbox where user_id=$1 and status='skipped'",
          [a.id],
        )
      ).rows[0].n,
    ).toBe(1);
  } finally {
    await guard.query('rollback');
    guard.release();
  }
});

it('rate-limits edits, requests and reports, validates fields, and supports explicit unlimited mode', async () => {
  const a = await user(),
    b = await user();
  await db.query(
    "insert into app_private.rate_events(user_id,action) select $1,'music' from generate_series(1,10)",
    [a.id],
  );
  await expect(saveMusic(a)).rejects.toThrow('rate_limited');
  expect(
    (await a.client.rpc('send_request', { p_match_id: await pair(a, b), p_fields: ['social'] }))
      .error?.message,
  ).toBe('invalid_input');
  await db.query(
    "insert into app_private.rate_events(user_id,action) select $1,'request' from generate_series(1,20)",
    [a.id],
  );
  expect(
    (await a.client.rpc('send_request', { p_match_id: await pair(a, b), p_fields: fields })).error
      ?.message,
  ).toBe('rate_limited');
  for (let i = 0; i < 5; i++)
    await rpc(a, 'report_match', {
      p_match_id: await pair(a, b),
      p_reason: 'other',
      p_details: 'Synthetic report',
    });
  expect(
    (
      await a.client.rpc('report_match', {
        p_match_id: await pair(a, b),
        p_reason: 'other',
        p_details: '',
      })
    ).error?.message,
  ).toBe('rate_limited');
  await db.query("delete from app_private.rate_events where user_id=$1 and action='request'", [
    a.id,
  ]);
  await db.query('update public.entitlements set free_limit=0 where user_id=$1', [a.id]);
  const previousMode = (
    await db.query("select value from app_private.config where key='unlimited_launch_mode'")
  ).rows[0].value;
  try {
    await config('unlimited_launch_mode', true);
    await send(a, b);
    expect((await rpc(a, 'get_me')).entitlement.unlimited).toBe(true);
  } finally {
    await config('unlimited_launch_mode', previousMode);
  }
});

it('exports only own data, requires stored admin membership and deletes with reservation release', async () => {
  const a = await user(),
    b = await user();
  await send(a, b);
  const exported = JSON.stringify(await rpc(a, 'export_my_data'));
  expect(exported).not.toContain(b.id);
  expect(exported).not.toContain('unsubscribe_token');
  expect(exported).not.toContain('@example.test');
  await db.query('insert into app_private.admins(user_id) values($1)', [a.id]);
  const report = await rpc(a, 'admin_funnel');
  expect(report.totals.signup).toBeGreaterThan(0);
  expect(JSON.stringify(report)).not.toContain(a.id);
  // User metadata cannot grant admin rights.
  await b.client.auth.updateUser({ data: { admin: true, isAdmin: true } });
  expect((await b.client.rpc('admin_funnel')).error?.message).toBe('not_allowed');
  await rpc(b, 'delete_my_account');
  expect((await rpc(a, 'get_me')).entitlement.reserved).toBe(0);
  expect((await db.query('select id from auth.users where id=$1', [b.id])).rows).toEqual([]);
  expect((await b.client.rpc('get_me')).error).toBeTruthy();
  expect(await rpc(a, 'get_matches')).toEqual([]);
});
