# Handoff

Written 2026-12-03. The product is built, runs locally end to end, and is tested. With your approval on 2026-12-03 it is deployed to your Supabase project and to Cloudflare Pages at https://getsamewave.pages.dev, and the code is in your private GitHub repository. No real email was sent, nothing was posted and no money was spent. **Public sign-up does not work yet: an email provider (B3, C4) must be connected first**; details in STATUS.md. Your private example folder was read locally only; it is gitignored and none of its content is in the repository, the tests or the documents.

What is left is only what needs you: approvals, sign-ins, a few decisions, and legal sign-off.

## 1. See it (5 minutes, no setup)

```bash
npm install
npm run dev:demo
```

Open http://127.0.0.1:5273. Sign in with any address and any six digits, enter a list, then use the "Demo controls" panel to make other listeners join, request and accept. Screenshots of every screen are in `docs/screenshots/final/`.

To run against the real local backend with two accounts, follow README.md ("Real local backend").

## 2. What works

| Area | State |
| --- | --- |
| Sign-in by emailed six-digit code (Google optional, off) | Working on local Supabase |
| Profile, 18+ confirmation, discovery consent, email-alert opt-in | Working |
| Manual list entry with ranks; edit later | Working |
| Screenshot import on the device, with review | Working; 5/5 on your own cards for artists, songs and genres. Limits in WRAPPED_IMPORT_RESULTS.md |
| Automatic matching when anyone saves a list | Working; SQL and TypeScript agree on shared fixtures |
| Honest waiting room, no invented activity | Working |
| Anonymous match with score and shared music | Working |
| Request, accept/decline, choose what to share, revoke | Working, enforced in the database |
| 5 free connections, held while pending, released on decline/expiry | Working, race-tested |
| Block, report | Working; handling reports is a manual procedure (OPERATIONS.md) |
| In-app notifications; email outbox with dedupe and unsubscribe | Working locally in capture mode; real sending needs your email provider |
| Export my data, delete my account | Working |
| Share card (image + text + tagged link) | Working |
| Founder-only aggregate funnel at `/admin` | Working; access refusal tested |
| Privacy notice and terms | Drafts with placeholders, labelled as drafts |
| Payments | Deliberately not built |

Test evidence (run 2026-12-02/03): unit 44 passed, database/API integration 19 passed, browser 17 passed on the demo build plus the two-user journey on real local Supabase, typecheck and lint clean, Supabase security advisor no issues, `npm audit` 0 vulnerabilities. Commands are in README.md.

## 3. Your actions

Ordered. Each one is an external change I did not make. Tell me "approved" for any of them and I can run the commands with you; sign-ins have to be done by you in your own browser. Never paste passwords, API keys or tokens into a chat.

### A. Decisions (no accounts needed)

| # | Decision | Recommendation |
| --- | --- | --- |
| A1 | Domain name | Needed for email and a stable address. Check the name is free of trade mark conflicts (LEGAL_CHECKLIST.md item 11). |
| A2 | Supabase region (permanent) | An EU region, for example Frankfurt |
| A3 | Operator identity and public contact email for the legal pages | Required before public launch |
| A4 | Keep thresholds 25 (show) / 40 (alert)? | Keep for launch, review with real data (MATCHING_ALGORITHM.md) |
| A5 | Temporary unlimited connections at launch? | Keep off unless early match coverage is low (MONETIZATION.md) |
| A6 | Google sign-in at launch? | Leave off; email code is enough |
| A7 | Private GitHub repository for the code? | Recommended as a backup. The GitHub CLI on this machine is already signed in; I have not created a repository. |

### B. Sign-ins only you can do

| # | Service | Current state on this machine | Command / link |
| --- | --- | --- | --- |
| B1 | Supabase | CLI not signed in | `npx supabase login` (or create an account at https://supabase.com) |
| B2 | Cloudflare | Wrangler not signed in | `npx wrangler login` (or https://dash.cloudflare.com/sign-up) |
| B3 | Resend | No account known | https://resend.com/signup, then verify the domain |
| B4 | Domain registrar | Unknown | DNS access is needed for B3 and for the site |
| B5 | GitHub | Signed in | Only if A7 is yes |

All three services have free tiers that cover a launch (limits in DEPLOYMENT.md). Stop and tell me if any step asks for payment.

### C. Approvals I need before doing anything external

| # | Action | What it changes |
| --- | --- | --- |
| C1 | Create the Supabase project and push the schema | Creates a hosted database (DEPLOYMENT.md steps 1 to 3) |
| C2 | Add DNS records for email and the site | Your domain's DNS |
| C3 | Deploy the site to Cloudflare Pages | A public URL exists (it can stay unlisted) |
| C4 | Turn on real email sending | Real emails to people who sign up |
| C5 | Create a private GitHub repository and push | Code leaves this machine |
| C6 | Publish any launch post | Public. You publish these yourself; drafts are in MARKETING_CONTENT.md |

### D. Legal gate (before inviting the public)

LEGAL_CHECKLIST.md lists 21 items with sources. The ones that block a public launch are 1 to 9: operator identity, the Tunisian declaration and transfer rules, whether and how GDPR applies, consent wording, processor agreements, age policy, retention periods, and the terms. This needs a lawyer; I have not claimed compliance anywhere.

### E. Before posting anywhere

No community's rules could be read from this environment (Reddit blocked automated access). Read each sidebar or ask the moderators first; LAUNCH_PLAN.md has the route per channel and a permission-request message. Do not post where promotion is not allowed.

## 4. Suggested order

1. Run the demo and the two-account local flow. Tell me what to change.
2. A1 to A3, B1 to B4.
3. C1 to C3 on a private URL, then the smoke test in DEPLOYMENT.md step 6 with your own two addresses.
4. Legal gate (D) in parallel.
5. C4, make yourself admin, then launch per LAUNCH_PLAN.md.

## 5. Known gaps and risks

- **Cold start.** With few users most people will wait. The product says so honestly; the launch plan concentrates early users. This is the main product risk and code cannot fix it.
- **Sign-up ceiling:** about 30 sign-in emails an hour on Supabase custom SMTP and 100 emails a day on Resend's free plan. A successful post can exceed this; space posts out or upgrade first.
- **Free Supabase projects pause after a week idle and have no backups.** OPERATIONS.md has a manual backup routine.
- **Moderation is manual** (SQL procedures). Fine for a small launch; an admin screen is the first thing to build if reports come in.
- **Import is tuned on one account's 2026 cards** in English. Other formats may read partly; manual entry always works.
- **Scores are coarse** with five-item lists and thresholds were tuned on invented data.
- **The database code is dense.** It is tested but should be reformatted before the next big change.
- **Local test note:** on this machine the real-backend browser test must run by itself (`npm run test:e2e:real`); when Docker's disk is busy the local database takes seconds to commit and sign-in can time out. This is a local resource limit, and the sign-in screen recovers with a retry.
- **No live updates:** new matches and requests appear on load or when the tab regains focus.

## 6. Where things are

README.md (run and test), DEPLOYMENT.md, OPERATIONS.md, MATCHING_ALGORITHM.md, WRAPPED_IMPORT_RESULTS.md, DESIGN_DECISION.md, LAUNCH_PLAN.md, MARKETING_CONTENT.md, MONETIZATION.md, LEGAL_CHECKLIST.md, CONTRACTS.md, STATUS.md. Research notes with dated sources are in `docs/research/`.

To continue with me later: "Read STATUS.md and HANDOFF.md, inspect git status and continue."

## Search engines (founder, 10 minutes)

The site is ready for search: a guide page at `/audio-twin/` with FAQ structured data, a sitemap, `llms.txt` for AI assistants, and crawler-readable text on the homepage. To get indexed faster:

1. **Google Search Console** (https://search.google.com/search-console): add the URL-prefix property `https://getsamewave.pages.dev/`, verify with the HTML-tag method (send me the tag and I add it to `index.html`), then submit `https://getsamewave.pages.dev/sitemap.xml` and request indexing for `/` and `/audio-twin/`.
2. **Bing Webmaster Tools** (https://www.bing.com/webmasters): import from Google Search Console. Bing also feeds ChatGPT search and Copilot.
3. A custom domain later is the single biggest SEO upgrade; `pages.dev` subdomains rank, but a real domain earns trust and links faster.
