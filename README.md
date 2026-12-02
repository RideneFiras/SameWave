# Samewave

**Find the listener whose year in music sounded like yours.**

Samewave compares people's top artists, songs and genres and tells you when someone lands close to you. Matches are anonymous: you see a score and the music you share, nothing else. Names and social handles appear only after both people agree, and each person chooses exactly what to show.

Independent project. Not affiliated with, sponsored by or endorsed by Spotify. It does not use a Spotify login or API and does not identify anyone's official Audio Twin.

## How it works

1. **Bring your lists.** Type your top five artists, songs and genres, or drop in your own Wrapped screenshots. Screenshots are read in the browser and never uploaded; you review every line before saving.
2. **Wait, honestly.** Every time anyone saves a list it is compared with yours. If nobody is close yet the app says so. There is no invented activity.
3. **Agree, then connect.** Send a request to an anonymous match. If they accept, each of you reveals only what you picked: a nickname and, optionally, a social handle. Either side can stop sharing, block or report at any time.

## What is in the product

| Area | Details |
| --- | --- |
| Accounts | Sign-in by emailed six-digit code, adults only, explicit consent for discovery and for email alerts |
| Lists | Manual entry with ranks, on-device screenshot import (Tesseract.js, self-hosted, about 7 MB on first use), edit any time |
| Matching | Rank-weighted overlap across artists, songs and genres, computed in Postgres and mirrored in TypeScript, verified against shared fixtures |
| Connections | Request, accept or decline, per-connection sharing choices, revoke, 5 free connections with fair holds and releases |
| Safety | Block, report, row-level security on every table, identities released only by a mutual grant |
| Notifications | In-app inbox, opt-in email alerts through an outbox with dedupe and one-click unsubscribe |
| Your data | Export as JSON, delete account immediately, pause discovery |
| Growth | Share card (image, text, tagged link) that shows your music and never your matches |
| Founder tools | Aggregate funnel at `/admin`, restricted to admin accounts |
| Legal | In-app privacy notice and terms (drafts awaiting counsel), non-affiliation notice on every page and email, [LEGAL_CHECKLIST.md](LEGAL_CHECKLIST.md) |

## Built with

React 19, TypeScript, Vite, plain CSS with design tokens, Supabase (Postgres, Auth, Edge Functions), Tesseract.js for on-device OCR, Vitest and Playwright. Designed to run on free tiers of Supabase, Cloudflare Pages and Resend.

**Privacy by construction:** a strict Content-Security-Policy lets the browser talk only to the site and its own Supabase project; a browser test fails if a screenshot import contacts any other origin; the service key never reaches the frontend.

## Status

The product is complete and tested end to end on a local stack. It is not deployed yet: hosting, email sending and the legal sign-off need the founder. See [HANDOFF.md](HANDOFF.md).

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

## License

All rights reserved. No license is granted to copy, modify or redistribute this code.
