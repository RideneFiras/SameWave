# Backend contract (frozen interface between UI and database)

The UI talks to Supabase only through Supabase Auth and the RPCs below. TypeScript shapes live in `src/lib/contracts.ts`; RPCs return JSON with **camelCase keys matching those interfaces exactly**. Reference matching and normalisation code lives in `src/lib/matching.ts` and `src/lib/normalize.ts`; SQL must give identical results for the parity fixtures in `tests/fixtures/`.

## Platform rules (Supabase, verified 2026-12-02)

- Postgres 17, local stack via `npx supabase` (CLI 3.5). `api.auto_expose_new_tables` is `false`: nothing is reachable without explicit `grant`.
- Two schemas:
  - `public`: tables (RLS enabled on every one) and thin `security invoker` RPC wrappers.
  - `app_private`: all `security definer` functions, config, admin list, job queue. Not in the exposed API schemas. `authenticated` gets `usage` on the schema and `execute` only on the specific functions the wrappers call. `anon` gets execute only on `track_event`.
- Every function: `set search_path = ''`, fully qualified names, `revoke all on function ... from public` then explicit grants. Caller identity is always `(select auth.uid())`; never accept a user id parameter; never read user-editable JWT metadata for authorisation.
- Client roles get **no direct table privileges** except `select` on own rows where listed below. All writes go through RPCs.
- Errors raised to clients use `raise exception using errcode = 'P0001', message = '<code>'` where `<code>` is one of: `not_authenticated`, `profile_incomplete`, `invalid_input`, `rate_limited`, `quota_exhausted`, `not_available`, `not_allowed`. `not_available` is the generic answer for anything about another user (missing, blocked, expired, not yours) so responses cannot be used to enumerate.
- Other users are never identified to a client. The only handle a client gets for another listener is a `match_id` (uuid).

## Tables (public)

All have `created_at timestamptz default now()`. FKs to `auth.users(id) on delete cascade` unless noted.

| Table | Columns (key ones) | Client access |
| --- | --- | --- |
| `profiles` | `user_id pk`, `nickname` (2-24 chars), `adult_attested_at`, `discoverable bool`, `updated_at`, `first_searchable_at`, `first_match_at` | select own |
| `music_items` | `user_id`, `kind` (`artist`/`track`/`genre`), `rank` (1..20), `display`, `artist_display` (tracks), `norm`; unique `(user_id, kind, rank)` and `(user_id, kind, norm)`; index `(kind, norm)` | select own |
| `listening_stats` | `user_id pk`, `minutes int` (0..600000, nullable) | select own |
| `consent_events` | `user_id`, `purpose` (`adult_attestation`, `discovery`, `email_alerts`, `share_fields`), `granted bool`, `version text`, `detail jsonb` | none (export only) |
| `notification_preferences` | `user_id pk`, `email_alerts bool default false`, `unsubscribe_token uuid` | select own (not the token) |
| `private_contacts` | `user_id pk`, `platform`, `handle` (1-60 chars) | select own |
| `matches` | `id uuid pk`, `user_a`, `user_b` with check `user_a < user_b`, unique `(user_a, user_b)`, `score int`, `algorithm_version`, `evidence_a jsonb`, `evidence_b jsonb` (each side's view, own spelling), `status` (`active`/`stale`), `alerted_a_at`, `alerted_b_at`, `updated_at` | none |
| `connection_requests` | `id`, `match_id`, `sender`, `recipient`, `status` (`pending`/`accepted`/`declined`/`cancelled`/`expired`), `offered_fields text[]`, `expires_at`, `resolved_at`; partial unique index on `match_id` where status in (`pending`,`accepted`) so one live request per pair in either direction | none |
| `sharing_grants` | `match_id`, `owner`, `recipient`, `fields text[]` (subset of `nickname`,`social`,`top_lists`), `revoked_at`; unique `(match_id, owner)` | none |
| `blocks` | `blocker`, `blocked`, unique pair | none |
| `reports` | `reporter`, `reported` (`on delete set null`), `match_id` nullable, `reason`, `details` (<= 1000 chars), `status default 'open'` | none |
| `entitlements` | `user_id pk`, `free_limit int default 5`, `consumed int default 0`, `premium bool default false` | select own |
| `credit_ledger` | `user_id`, `request_id`, `kind` (`reserve`/`release`/`consume`), unique `(request_id, kind)` | none |
| `notifications` | `id`, `user_id`, `kind`, `match_id`, `read_at`, `dedupe_key`, unique `(user_id, dedupe_key)` | none (RPC) |
| `notification_outbox` | `id`, `user_id`, `channel default 'email'`, `kind`, `dedupe_key unique`, `payload jsonb` (no identities, no addresses), `status` (`pending`/`sending`/`sent`/`failed`/`skipped`), `attempts`, `next_attempt_at`, `last_error` | none |
| `funnel_daily` | `day date`, `event text`, `count bigint`, pk `(day, event)` | none |

`app_private`: `config(key text pk, value jsonb)` seeded with `dashboard_threshold` 35, `alert_threshold` 60 (tuned on synthetic fixtures from the 70/85 starting point; see MATCHING_ALGORITHM.md), `free_limit` 5, `unlimited_launch_mode` false, `premium_enabled` false, `request_expiry_days` 7, `music_edits_per_hour` 10, `requests_per_day` 20, `consent_version` "2026-12-draft"; `admins(user_id pk)`; `match_jobs(user_id pk, enqueued_at, attempts, locked_at)`; `rate_events(user_id, action, at)`.

Reserved credits are derived, not stored: `reserved = count(pending, unexpired outgoing requests)`. Available = `free_limit - consumed - reserved`, unlimited when `premium` or `unlimited_launch_mode`.

## RPCs (public wrappers, `authenticated` only unless noted)

| RPC | Behaviour |
| --- | --- |
| `get_me() -> jsonb` (`Me`) | Profile (null until saved), music lists in rank order, contact, entitlement, `searchable`, `isAdmin`. Creates the entitlement and preference rows if missing. |
| `save_profile(p_nickname text, p_adult bool, p_discoverable bool, p_email_alerts bool)` | `p_adult` must be true. Validates nickname. Upserts profile and preferences. Writes consent events when a value is first set or changes. Enqueues a match job. |
| `save_music(p_artists jsonb, p_tracks jsonb, p_genres jsonb, p_minutes int)` | Arrays of `{name}` / `{title, artist}` in rank order. Trims, drops blanks, dedupes by normalised key (first wins), truncates to 20/20/10, rejects strings over 120 chars. Rate limit `music_edits_per_hour`. Replaces all items atomically, enqueues a match job, then runs the worker for this user inside the same call (failure of the worker must not fail the save). |
| `set_discoverable(p_value bool)` | Consent event. Turning off marks the user's matches `stale` is NOT required; instead hidden profiles are excluded from new matching, new requests and alerts. Turning on enqueues a job. |
| `set_email_alerts(p_value bool)` | Consent event. |
| `save_contact(p_platform text, p_handle text)` | Null platform deletes the contact. |
| `get_matches() -> jsonb` (`MatchView[]`) | Active matches with score >= dashboard threshold, or any match that has a request or connection, excluding pairs with a block in either direction and counterparts who are not discoverable (unless connected). Evidence is the caller's side. Ordered by score desc, created_at asc, id. Expires overdue requests first. |
| `send_request(p_match_id uuid, p_fields text[])` | Caller must be in the match, both profiles searchable and discoverable, no block, no live request for the pair in either direction, fields non-empty subset containing `nickname`. `social` requires a saved contact. Locks the caller's entitlement row (`for update`), expires overdue requests, checks rate limit and quota, inserts request + `reserve` ledger row + recipient notification (+ outbox row when the recipient opted in). Quota failure raises `quota_exhausted` and increments funnel `quota_reached`. |
| `respond_request(p_request_id uuid, p_action text, p_fields text[])` | Caller must be the recipient, status pending, not expired, no block. `accept`: locks the **sender's** entitlement row, re-checks sender quota excluding this reservation, increments `consumed`, writes `consume` ledger row, sets status, creates two `sharing_grants` (sender: offered fields; recipient: `p_fields`, same validation), notifies sender. `decline`: sets status, `release` ledger row, notifies sender with a neutral notification. Replays are idempotent no-ops returning `not_available`. |
| `cancel_request(p_request_id uuid)` | Sender only, pending only. Releases. |
| `get_connections() -> jsonb` (`ConnectionView[]`) | Accepted pairs without a block. `theirs` is built **live** from the other user's current data restricted to their unrevoked grant fields. `mine` is my current field list. |
| `update_sharing(p_match_id uuid, p_fields text[])` | Replaces my grant fields; empty array revokes (sets `revoked_at`). Consent event. |
| `block_match(p_match_id uuid)` | Inserts block, revokes both grants, cancels pending requests for the pair (releasing credits), marks match stale. Consumed credits are not refunded. |
| `report_match(p_match_id uuid, p_reason text, p_details text)` | Stores report. No automatic action. Max 5 reports per day per user. |
| `get_notifications() -> jsonb` (`NotificationView[]`) | Latest 50. |
| `mark_notifications_read(p_ids uuid[])` | Own rows only. |
| `export_my_data() -> jsonb` | Own profile, music, stats, contact, preferences (no token), consent events, own requests (without the counterpart's id), own grants, entitlement. |
| `delete_my_account()` | Revokes grants, cancels pending requests (releasing other users' reservations), removes all app rows, anonymises reports the user filed about others only by cascade rules, deletes the `auth.users` row. |
| `track_event(p_event text)` (`anon` + `authenticated`) | Only `visit` and `share`. Increments `funnel_daily`. No identifiers stored. |
| `admin_funnel() -> jsonb` (`FunnelReport`) | Raises `not_allowed` unless caller is in `app_private.admins`. Aggregates only. |
| `unsubscribe_email(p_token uuid)` (`anon` + `authenticated`) | Turns email alerts off for the matching token; always returns void, no hint whether the token existed. |

Server-side funnel increments: `signup` (first `save_profile`), `profile_completed` and `waiting` (first time searchable), `match_created` (new match at or above dashboard threshold), `request_sent`, `request_accepted`, `quota_reached`.

## Matching worker (`app_private`)

- `normalize_text(text)`, `compare_key(text)` (normalised text with all spaces removed; the key actually stored and compared, so OCR spacing differences do not split an entry), `strip_featuring(text)`, `primary_artist(text)`, `track_key(title, artist)`: must equal the TypeScript functions for `tests/fixtures/normalize.json`.
- `compute_match(user_x uuid, user_y uuid) -> jsonb`: must equal `computeMatch` for `tests/fixtures/matching.json` (score, shared lists, capped flag, depths; similarities to 3 decimals).
- `process_match_jobs(p_limit int default 20, p_only_user uuid default null)`: claims jobs with `for update skip locked`; for each job user (must be searchable and discoverable) finds candidates through the `(kind, norm)` index: other searchable, discoverable, unblocked users sharing at least 3 artist/track keys, ordered by shared count, at most 200 per run with a keyset cursor stored on the job when more remain. Upserts the canonical pair row. Existing matches of the user that no longer qualify are marked `stale`. Never scans all pairs.
- Alerts: when a pair's score first reaches the alert threshold (`alerted_x_at is null`), insert a `new_match` notification for each side with dedupe key `match:<match_id>` and, if that user has email alerts on, one outbox row with the same dedupe key. Re-running, re-saving or score drift never creates a second alert for the same pair.
- `expire_requests()`: sets overdue pending requests to `expired`, writes `release` rows, notifies senders once.
- `claim_outbox(p_batch int)` / `complete_outbox(p_id uuid, p_ok bool, p_error text)`: `service_role` only. Claim marks rows `sending`, increments attempts, uses `skip locked`, at most 20 per call. Failure reschedules with exponential backoff (5 min x 2^attempts, max 5 attempts, then `failed`). Rows for users who have since turned alerts off are marked `skipped`. Claim returns the recipient's auth email only to `service_role`.
- pg_cron (guarded with `if exists (select 1 from pg_extension where extname = 'pg_cron')`): every 5 minutes `process_match_jobs`, hourly `expire_requests`.

## Tests required

Vitest integration suite in `tests/integration/` using `@supabase/supabase-js` against the local stack (URL and keys from `npx supabase status -o env`), synthetic accounts only, signing in with email OTP read from Mailpit (`http://127.0.0.1:54324`) or with password sign-up if simpler. Cover: anonymous and cross-user direct table reads and writes are refused for every table; RPC authorisation; mutual consent and live revocation; block; deletion; duplicate and reverse requests; concurrent quota (parallel `send_request` calls at the limit, and parallel accepts); request expiry and credit release; outbox idempotency and backoff; alert dedupe on repeated saves; discovery pause; rate limits; parity fixtures for normalisation and matching.
