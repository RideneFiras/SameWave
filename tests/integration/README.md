# Backend integration handoff

Run from branch `backend`, against a disposable local `samewave` stack only:

```
npx supabase db reset
npx vitest run --project integration
npx supabase db lint
npx supabase db advisors --type security
```

Helpers use `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and `SUPABASE_DB_URL`. Missing keys are read in memory from `npx supabase status -o env`; status output is never logged. Defaults are API port 54321 and database port 54322. Both URLs must be local. Accounts have random `listener-...@example.test` addresses, are created with the admin API, and sign in with passwords for real user JWTs. Account cleanup cascades their rows. A test that changes launch configuration restores its prior value. Outbox tests lock unrelated queue rows to avoid claiming them. No test sends email; the Edge Function tests substitute both the client and fetch implementation.

The database suite contains 15 cases, including loops over all normalization and matching fixtures, all public table access boundaries, and authenticated workflows. The Edge Function suite contains 4 independent mocked cases. Do not treat mocked tests as database validation.

## Implementation decisions

- Only the common evidence already present in the caller's own lists is visible before acceptance. Full counterpart lists require an accepted, unblocked pair and an unrevoked `top_lists` grant. `topLists.minutes` remains null even with that grant, because minutes are owner-only.
- The outbox has a globally unique dedupe key, while each pair event has two recipients. Its key is `<logical notification key>:<recipient UUID>`; the in-app notification retains `match:<match UUID>`. No identity is placed in its payload, which is constrained to `{}`. Only service-role claim results include auth email and unsubscribe token.
- Nonempty sharing field sets require nickname, including updates. Empty updates revoke. A withdrawn sender contact makes acceptance return generic `not_available` rather than exposing the reason.
- Acceptance requires both profiles still searchable and discoverable. Existing accepted connections remain accessible when discovery is paused, subject to grants and blocks. Pending notification emails are checked again at claim time for consent, visibility and blocks.
- All request state changes use one transaction advisory lock in addition to sender entitlement row locks. This intentionally favors simple correctness for the MVP over request mutation throughput. Live-request and ledger unique constraints provide additional safeguards.
- Request replay raises `not_available` without changing the original request or consuming another credit.
- `quota_reached` cannot persist in the same PostgreSQL transaction that raises the required `quota_exhausted` exception. Its attempted increment rolls back. No separate connection, external analytics call, or relaxed error contract was introduced to work around this. The lead must resolve that contract conflict if durable counts of rejected quota attempts are required.
- Account deletion uses the frozen SQL RPC contract to delete `auth.users` with cascading FKs. RPC identity checks reject JWTs whose auth user no longer exists. Reports filed by the deleted user cascade; reports about that user retain a null reported ID. App rows and session rows cascade; this has not been verified locally.
- Notification leases expire after 15 minutes and retry with backoff; delivery failures retain only a generic code. `complete_outbox` has the frozen signature without a lease token, so an extremely late completion after a lease has been reclaimed cannot be distinguished from the current attempt. Provider idempotency is bounded by the provider's retention window. Both limitations need operational consideration before enabling delivery.
- Cron scheduling is guarded on an already-installed `pg_cron`; no extension is installed and no email sender schedule is created. The operator must configure Edge gateway authentication and pass `x-cron-secret` for a future scheduled sender invocation. No project config was edited.

## Actual verification in this sandbox (2026-12-02)

- `npx supabase migration new schema`, `matching`, `requests_credits`, `notifications_outbox`, `account_admin` created the five migration files. Initial CLI help calls encountered denied writes to user-level telemetry. No CLI installation or environment-home override was used.
- A direct TCP probe of `127.0.0.1:54322` initially returned `ECONNREFUSED`.
- `npx supabase db reset`: exit 1, Docker config/API access denied. No reset completed.
- `npx supabase db lint`: exit 1, local Postgres connection terminated unexpectedly.
- `npx supabase db advisors --type security`: exit 1, same connection failure (also a CLI deprecation notice).
- `npx vitest run --project integration`: exit 1 before collection, because Vite attempted to write its bundled config under the shared `node_modules/.vite-temp` junction.
- `npx vitest run --project integration --configLoader runner`: initial run had 4 failed mocked tests and 15 skipped database tests, with one failed database suite setup. Setup timed out obtaining local CLI status. The mocked failures came from a BOM preventing removal of the Deno import in the VM harness; that harness was corrected.
- `npx vitest run --project integration tests/integration/edge-function.test.ts --configLoader runner`: after the correction, **4 passed, 0 failed**, one passed file. Vite warns that its runner loader is deprecated.
- `npx tsc --noEmit --target ES2022 --module ESNext --moduleResolution bundler --esModuleInterop --skipLibCheck tests/integration/helpers.ts tests/integration/backend.test.ts`: rejected by TypeScript 6 because explicit files require `--ignoreConfig`.
- `npx tsc --ignoreConfig --noEmit --target ES2022 --module ESNext --moduleResolution bundler --esModuleInterop --skipLibCheck tests/integration/helpers.ts tests/integration/backend.test.ts tests/integration/edge-function.test.ts`: passed before the final review; final check results are reported in the contributor message.
- `npx eslint tests/integration supabase/functions/send-notifications/index.ts`: 0 errors, 1 warning that the Deno function is ignored by the repository ESLint configuration.
- `npx prettier --write 'tests/integration/*.ts' supabase/functions/send-notifications/index.ts`: passed.
- TypeScript transpilation of all three initial TS files returned no syntax diagnostics. `git diff --check` passed during review; final staged check is reported separately.

Migrations have **not been applied or SQL-parsed by a running Postgres instance**. Fixture parity, RLS, RPC authorization, deletion, concurrency, outbox persistence, cron availability and database advisors remain unverified. No deployment, remote project operation, account creation outside the local test design, or real email delivery occurred.

## Git delivery blocker

`git add -- supabase/migrations supabase/seed.sql supabase/functions tests/integration` failed because the shared Git metadata path `samewave-final/.git/worktrees/backend/index.lock` is outside this worktree's writable sandbox. No files were staged and no commit was created. The lead must stage and commit these files from an environment with access to the shared Git directory. No permissions were escalated and no Git lock or index was removed.

Final static checks after review: the `tsc --ignoreConfig` command listed above exited 0; `npx eslint tests/integration` exited 0 with no diagnostics; a Node whitespace scan of all 11 scoped files found 0 errors. `git diff --cached --check` had no staged content to inspect because staging was denied. The five SQL files were checked for balanced dollar-quote delimiters only; this is not SQL parsing or execution.
