<div align="center">

<img src="docs/images/banner.png" alt="Samewave: different lives, same soundtrack" width="100%" />

# Samewave

**Find everyone who listens like you.**

Add your top artists, songs and genres from Wrapped. Samewave matches you with listeners whose taste is close, shows you exactly what you share, and only reveals who anyone is when both people say yes.

[**getsamewave.pages.dev**](https://getsamewave.pages.dev) · Free · No Spotify login · 18+

![React](https://img.shields.io/badge/React_19-121212?style=flat-square&logo=react&logoColor=C7FF42)
![TypeScript](https://img.shields.io/badge/TypeScript-121212?style=flat-square&logo=typescript&logoColor=B7A1FF)
![Supabase](https://img.shields.io/badge/Supabase-121212?style=flat-square&logo=supabase&logoColor=C7FF42)
![Cloudflare Pages](https://img.shields.io/badge/Cloudflare_Pages-121212?style=flat-square&logo=cloudflare&logoColor=FF784E)
![Playwright](https://img.shields.io/badge/Tested_with_Playwright-121212?style=flat-square&logo=playwright&logoColor=C7FF42)

<a href="https://www.instagram.com/p/DgeNLMfMmSd/"><img src="docs/images/promo-video.jpg" alt="Play the Samewave promo video on Instagram" width="260" /></a>

<sub>▶ <a href="https://www.instagram.com/p/DgeNLMfMmSd/"><b>Watch the promo video on Instagram</b></a></sub>

</div>

---

## The idea

Every December millions of people post their Wrapped, and the first question is always the same: *who else listens to this?*

Wrapped 2026 added an "Audio Twin" card: somewhere there is one listener whose year sounded like yours, and you will never know who. Within hours, a wave of "find my Audio Twin" sites appeared. They all work the same way: you post clues from your card and hope that one specific person, out of hundreds of millions, signs up on the same site you picked.

Samewave takes the other road. **You don't need your one twin.** Add your top 5 and you are matched with *everyone* whose taste is close: a score, the artists and songs you share, and a choice to connect. Several matches instead of one long shot.

## How it works

<div align="center">
<img src="docs/images/flow.png" alt="Three phone screens: the match score, the inbox after both said yes, and the shareable story card" width="100%" />
</div>

1. **Bring your top 5.** Type your artists, songs and genres, or drop in your Wrapped screenshots. They are read *on your phone* and never uploaded. You check every line before saving.
2. **Get matched.** Every new listener is compared with everyone else. When someone lands close, you see an anonymous match: a score out of 100 and exactly what you have in common. A phone notification tells you the moment it happens.
3. **Say yes, both of you.** Ask to connect and choose what to reveal: a nickname, a social handle, or both. Nothing is shown until the other person accepts, and either of you can stop sharing at any time.
4. **Share the moment.** One tap makes an "I found my music twin" story for Instagram, TikTok, X or WhatsApp, tagged `#samewavematch`.

## Screens

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/final/01-landing-mobile.png" width="200" /><br /><sub>Landing</sub></td>
    <td align="center"><img src="docs/screenshots/final/06-music-filled-mobile.png" width="200" /><br /><sub>Your top 5</sub></td>
    <td align="center"><img src="docs/screenshots/final/07-waiting-searching-mobile.png" width="200" /><br /><sub>Searching</sub></td>
    <td align="center"><img src="docs/screenshots/final/09-match-new-mobile.png" width="200" /><br /><sub>The match reveal</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/final/10-match-pending-mobile.png" width="200" /><br /><sub>Ask to connect</sub></td>
    <td align="center"><img src="docs/screenshots/final/13-inbox-mobile.png" width="200" /><br /><sub>Requests and connections</sub></td>
    <td align="center"><img src="docs/screenshots/final/09-match-story-export-mobile.png" width="200" /><br /><sub>Story card</sub></td>
    <td align="center"><img src="docs/screenshots/final/15-settings-mobile.png" width="200" /><br /><sub>Settings and your data</sub></td>
  </tr>
</table>

<sub>All names and lists in the screenshots are invented.</sub>

## What makes it different

| | Audio Twin finder sites | Samewave |
| --- | --- | --- |
| Who you can match with | One assigned person, if they find the same site | Everyone whose taste is close |
| What you need | Your Audio Twin card | Any top 5 (Wrapped screenshots optional) |
| What you see | A guess from city, age and star sign | A score and the exact artists, songs and genres you share |
| Identity | Varies | Hidden until both accept, revocable any time |
| Screenshots | Often uploaded | Read on your device, never uploaded |

## Privacy by design

- **No Spotify login, no API, no listening history.** Samewave only knows the list you type.
- **On-device screenshot reading** with a self-hosted OCR engine. A browser test fails the build if an import ever contacts another server.
- **Row-level security on every table.** Other listeners' ids never reach the browser; identities are released only by a mutual, revocable grant.
- **No ads, no trackers, no third-party analytics.** Visits are counted as anonymous totals, with bots filtered out.
- **Your data, your call.** Export everything as JSON or delete your account instantly from settings.

## Built with

| Layer | Stack |
| --- | --- |
| App | React 19, TypeScript, Vite, React Router, Motion, plain CSS design tokens, Satoshi and General Sans |
| Backend | Supabase: Postgres 17 with row-level security, Auth (Google), Edge Functions, pg_cron |
| Matching | Rank-weighted overlap in SQL, mirrored in TypeScript and checked against shared fixtures |
| Screenshot import | Tesseract.js, self-hosted, runs entirely in the browser |
| Notifications | Web Push (VAPID) via an Edge Function, installable as a home-screen app |
| Hosting | Cloudflare Pages with a strict Content-Security-Policy |
| Tests | Vitest (unit and database), Playwright (desktop and 390 px phone) |

```mermaid
flowchart LR
  U[Phone or browser] -->|lists, requests| P[Cloudflare Pages<br/>React app]
  P -->|publishable key + RLS| S[(Supabase Postgres)]
  S -->|on save| M[SQL matcher]
  M -->|new match| Q[Notification queue]
  C[pg_cron, every minute] --> F[Edge Function send-push]
  F --> Q
  F -->|Web Push| U
```

## Run it locally

Requirements: Node 22+, and Docker for the real backend.

```bash
npm install
npm run dev:demo        # http://127.0.0.1:5273, invented listeners, nothing leaves the browser
```

Sign in with any address and any six digits; a "Demo controls" panel lets you play the other listeners.

With the real backend (Supabase in Docker):

```bash
npm run db:start                     # Postgres, Auth, Mailpit
cp .env.example .env.local           # paste PUBLISHABLE_KEY from: npx supabase status -o env
npm run dev
```

## Tests

| Command | Covers |
| --- | --- |
| `npm run typecheck` · `npm run lint` | Strict TypeScript, ESLint |
| `npm test` | Matching, normalisation, screenshot parser (44 tests) |
| `npm run test:integration` | SQL, row-level security, matching, connections, analytics, notifications against local Supabase (22 tests) |
| `npm run test:e2e:demo` | Full browser journeys on the production build, desktop and phone, under the production CSP (21 tests) |
| `node scripts/simulate.mjs --users 400` | Matching simulation: 400 synthetic listeners through the real API, reports coverage, scores and speed |

## Project structure

```
src/
  screens/        One file per screen (landing, sign-in, matches, share, admin, legal...)
  components/     Shared UI, the record artwork, the match reveal, notifications prompt
  lib/            Contracts, matching, screenshot import, backends (Supabase and demo), push
  styles/         Design tokens and styles
supabase/
  migrations/     Schema, RLS, matching worker, connections, analytics, push
  functions/      send-notifications (email), send-push (web push)
tests/            Unit and database tests, synthetic fixtures
e2e/              Playwright browser journeys
scripts/          Screenshots, simulation, fixtures, video tooling
public/           Icons, manifest, service worker, OCR engine, fonts
docs/             Everything else (below)
marketing/        Launch images, reel and captions
```

## Documentation

| | |
| --- | --- |
| **Product** | [Matching algorithm](docs/product/MATCHING_ALGORITHM.md) · [Screenshot import results](docs/product/WRAPPED_IMPORT_RESULTS.md) · [Backend contract](docs/product/CONTRACTS.md) |
| **Design** | [Design decision](docs/design/DESIGN_DECISION.md) · [Design system](docs/spec/DESIGN.md) · [Redesign changes](docs/design/REDESIGN_CHANGES.md) |
| **Operations** | [Deployment](docs/operations/DEPLOYMENT.md) · [Operations and moderation](docs/operations/OPERATIONS.md) · [Founder handoff](docs/operations/HANDOFF.md) · [Build log](STATUS.md) |
| **Business** | [Legal checklist](docs/business/LEGAL_CHECKLIST.md) · [Monetisation](docs/business/MONETIZATION.md) |
| **Launch** | [Launch plan](docs/launch/LAUNCH_PLAN.md) · [Tonight's checklist](docs/launch/TONIGHT.md) · [Marketing drafts](docs/launch/MARKETING_CONTENT.md) |
| **Original brief** | [docs/spec](docs/spec/) |

---

<div align="center">
<sub>Samewave is an independent project by Firas Ridene. It is not affiliated with, sponsored by or endorsed by Spotify. Spotify and Wrapped are trademarks of Spotify AB.<br />All rights reserved. Fonts: Satoshi and General Sans by the Indian Type Foundry, used under the ITF Free Font License.</sub>
</div>
