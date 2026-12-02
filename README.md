# Samewave

Samewave pairs listeners whose year in music looks alike. You enter your top artists and songs (by hand, or read from your own Wrapped screenshots on your device), then wait. When a similar listener joins, both of you see an anonymous match: a score and the music you share. Names and handles appear only after both agree, and only the items each person chose.

Independent project. Not affiliated with, sponsored by or endorsed by Spotify. It does not use a Spotify login or API and does not identify anyone's official Audio Twin.

Status: local MVP, complete and tested. Not deployed. See [HANDOFF.md](HANDOFF.md) for what the founder needs to do next.

## Run it

Requirements: Node 22+ and, for the real backend, Docker.

```bash
npm install
```

**Demo mode** (no backend, invented listeners, data stays in the browser):

```bash
npm run dev:demo          # http://127.0.0.1:5273
```

Sign in with any address and any six digits. A "Demo controls" panel lets you play the other listeners.

**Real local backend** (Supabase in Docker: Postgres, Auth, Mailpit):

```bash
npm run db:start                      # first run downloads images
cp .env.example .env.local            # then paste PUBLISHABLE_KEY from: npx supabase status -o env
npm run dev                           # http://127.0.0.1:5273
```

Sign-in emails are captured locally at http://127.0.0.1:54324 and are never sent. Open two browser profiles to act as two listeners. `npm run db:reset` wipes and rebuilds the database.

Without `.env.local` and without demo mode the app shows a "not configured" page. It never falls back to invented data silently.

## Test it

| Command | What it covers | Last result (2026-12-02) |
| --- | --- | --- |
| `npm run typecheck` | TypeScript, strict | clean |
| `npm run lint` | ESLint | clean |
| `npm test` | Matching, normalisation, import parser (unit) | 44 passed |
| `npm run test:integration` | SQL, RLS, RPCs, credits, concurrency, outbox, Edge Function against local Supabase | 19 passed |
| `npm run test:e2e:demo` | Browser journeys on the production demo build, desktop and 390 px, including the real on-device screenshot reader, under the production Content-Security-Policy | 17 passed |
| `npm run test:e2e:real` | Two real users on local Supabase: sign-up by emailed code, no match, match, request, acceptance, revoke, admin refusal, deletion | 1 passed |
| `npx supabase db advisors --type security` | Supabase security advisor | no issues |
| `npm audit` | Dependencies | 0 vulnerabilities |

`npm run test:e2e` runs both browser suites in sequence. `npm run screenshots` (with `npm run dev:demo` running) regenerates `docs/screenshots/final/`. `npm run fixtures` regenerates the synthetic test cards.

## Layout

```
src/lib/contracts.ts        Types shared by the UI and both backends
src/lib/matching.ts         Reference scoring (mirrored in SQL, checked by shared fixtures)
src/lib/import/             On-device screenshot reader (OCR, parser, merge)
src/lib/backend/            demo.ts (localStorage) and supabase.ts behind one interface
src/screens/, components/   UI
supabase/migrations/        Schema, RLS, matching worker, credits, outbox
supabase/functions/         send-notifications (email outbox worker)
tests/, e2e/                Unit, integration and browser tests
docs/                       Research notes and screenshots
```

## Documents

| File | Purpose |
| --- | --- |
| [HANDOFF.md](HANDOFF.md) | Founder checklist: approvals, accounts, decisions |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Step-by-step production setup |
| [OPERATIONS.md](OPERATIONS.md) | Running it: moderation, monitoring, incidents |
| [MATCHING_ALGORITHM.md](MATCHING_ALGORITHM.md) | How scores are computed and why |
| [WRAPPED_IMPORT_RESULTS.md](WRAPPED_IMPORT_RESULTS.md) | What the screenshot reader can and cannot do |
| [DESIGN_DECISION.md](DESIGN_DECISION.md) | Three concepts, the choice, refinements |
| [LAUNCH_PLAN.md](LAUNCH_PLAN.md), [MARKETING_CONTENT.md](MARKETING_CONTENT.md) | Launch sequence and ready-to-edit drafts |
| [MONETIZATION.md](MONETIZATION.md) | Plan for paid connections (not built) |
| [LEGAL_CHECKLIST.md](LEGAL_CHECKLIST.md) | Open legal items with sources |
| [CONTRACTS.md](CONTRACTS.md) | Backend contract: tables, RPCs, rules |
| [STATUS.md](STATUS.md) | Build log |
