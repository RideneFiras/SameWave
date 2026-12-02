# Research: infrastructure quotas and legal sources

Accessed 2026-12-02 by a research agent. "Verified" = read on the official page that day. Not legal advice.

## Supabase

- Data API exposure change (2026-04-28): new `public` tables are not exposed automatically. Every table needs explicit `grant` statements plus RLS. Missing grant returns `42501`.
- pg_graphql disabled by default; OpenAPI spec not served to the anon key on new projects.
- API keys: `sb_publishable_...` (browser, RLS-limited) and `sb_secret_...` (bypasses RLS, rejected from browsers). Legacy anon/service_role JWTs to be deprecated early 2027. Edge Functions read `SUPABASE_SECRET_KEYS`.
- Asymmetric JWT signing keys recommended; verify with `supabase.auth.getClaims()`.
- RLS guidance: enable on every exposed table; policies `to authenticated`; `(select auth.uid())`; views `with (security_invoker = true)`; security definer functions `set search_path = ''`, schema-qualified, never in an exposed schema.
- Auth email: built-in SMTP sends only to organisation team members at 2 emails/hour and is not for production. Custom SMTP starts at 30/hour. 60 s between OTP requests per user.
- Google OAuth: Web application client; redirect `https://<ref>.supabase.co/auth/v1/callback`; local `http://127.0.0.1:54321/auth/v1/callback`.
- Account deletion: official path is `auth.admin.deleteUser` with a secret key in an Edge Function.
- pg_cron: at most 8 concurrent jobs, 10 minutes per job. Availability on Free assumed, not stated.
- CLI v3 (2026-11-02): database commands target local by default; `--remote` replaces `--linked`; hosted mutations prompt unless `--yes`. `supabase init` may create `config.jsonc`; `[inbucket]` renamed `[local_smtp]`.
- Commands: `supabase start|stop|status`, `db reset`, `migration new`, `db push --remote [--dry-run]`, `link`, `functions deploy`, `test db`, `db lint`, `db advisors [--type security]`.
- Local ports: API 54321, Postgres 54322, Studio 54323, Mailpit 54324.
- Free plan: 500 MB database, 5 GB egress, 50,000 MAU, 2 active projects, paused after 1 week of inactivity, 500,000 Edge Function invocations, no automatic backups, 1-day logs.
- EU regions: eu-west-1 Ireland, eu-west-3 Paris, eu-central-1 Frankfurt, eu-north-1 Stockholm. Region cannot be changed later.
- Quota exceeded on Free: email, grace period, then Fair Use restrictions (pause, read-only, 402 on API). No overage rate listed for Free ("never billed" not stated verbatim).

## Cloudflare

- Pages docs now point new projects to Workers static assets; Pages has no sunset statement.
- Pages Free: 500 builds/month, 20,000 files, 25 MiB per file, 100 custom domains per project. Static asset requests free and unlimited. Functions 100,000 requests/day.
- SPA fallback on Pages is automatic when there is no top-level `404.html`.
- `_headers` lives in build output (`public/` with Vite).
- Commands: `npx wrangler login`, `npx wrangler whoami`, `npx wrangler pages project create <name> --production-branch main`, `npx wrangler pages deploy dist --project-name <name>`.
- Workers alternative: `wrangler.jsonc` with `assets.directory = ./dist`, `not_found_handling = single-page-application`, then `npx wrangler deploy`.

## Resend

- Free: 3,000 emails/month, 100/day, 3 domains. Over quota returns 429 (`daily_quota_exceeded` / `monthly_quota_exceeded`); nothing is queued.
- A verified domain is required (SPF, DKIM, MX records from the dashboard). Without it only test sends to the account's own address.
- Send: `POST https://api.resend.com/emails`, `Authorization: Bearer re_...`, body `{from, to, subject, html, text}`. Optional `Idempotency-Key` header (max 256 chars, 24 h).
- Bounce rate above 4% or spam above 0.08% may pause sending.

## Legal sources

### Tunisia

- Loi organique n° 2004-63 du 27 juillet 2004 (French text: https://www.ins.tn/sites/default/files/2020-04/Loi%2063-2004%20Fr.pdf):
  - Art. 7 prior declaration to the Instance for every processing operation.
  - Art. 14-15 sensitive data needs authorisation.
  - Art. 22 conditions on controller and processor (Tunisian nationality, residence).
  - Art. 27 express written consent. Art. 28 child data needs guardian consent and judge authorisation.
  - Art. 47 no disclosure to third parties without written consent.
  - Art. 50-52 transfers abroad need adequate protection and Instance authorisation in all cases.
  - Art. 90 criminal penalties for processing without declaration or authorisation.
- Decrees n° 2007-3003 and 2007-3004 (procedures): titles only, not opened.
- INPDP site could not be reached (DNS failures for inpdp.tn and inpdp.nat.tn). Founder must confirm the live URL and forms.
- Reform: draft organic law in parliamentary committee (press, 2025-07 to 2026-05); no adoption found. Treat 2004 law as in force.

### GDPR (EUR-Lex https://eur-lex.europa.eu/eli/reg/2016/679/oj)

Art. 3(2) territorial scope; Art. 6 lawful bases; Art. 8 child consent age; Art. 13 notices; Art. 27 EU representative; Art. 28 processors; Art. 33 breach notification in 72 h; Chapter V transfers. EDPB Guidelines 3/2018 (territorial scope), 9/2022 (breach notification).

### Processors

- Supabase DPA https://supabase.com/legal/dpa
- Cloudflare DPA https://www.cloudflare.com/cloudflare-customer-dpa/
- Resend DPA https://resend.com/legal/dpa (primary processing in the United States)

### Payments

Stripe does not list Tunisia as a supported country (https://stripe.com/global).

## Tesseract.js

- tesseract.js 7.0.0, Apache-2.0; tesseract.js-core Apache-2.0.
- By default the browser fetches the worker, wasm core and language data from jsDelivr. The image stays local, but that is still a third-party request. Self-host with `workerPath`, `corePath` (directory), `langPath`, `gzip: true`.

## Source list

Supabase: changelog.md; changelog/45329 (Data API exposure); docs/guides/api/api-keys; docs/guides/auth/signing-keys; docs/guides/database/postgres/row-level-security; docs/guides/auth/auth-smtp; docs/guides/auth/rate-limits; docs/guides/auth/social-login/auth-google; docs/guides/cron; pricing; changelog/supabase-cli-v3; docs/reference/cli/introduction; docs/guides/database/database-advisors; docs/guides/platform/billing-faq; docs/guides/platform/regions; docs/guides/platform/backups.

Cloudflare: developers.cloudflare.com/pages/platform/limits/; /pages/configuration/serving-pages/; /pages/configuration/headers/; /pages/get-started/direct-upload/; /workers/wrangler/commands/pages/; /workers/static-assets/.

Resend: resend.com/pricing; /docs/knowledge-base/account-quotas-and-limits; /docs/api-reference/emails/send-email; /docs/dashboard/domains/introduction.

Tesseract.js: registry.npmjs.org/tesseract.js/latest; github.com/naptha/tesseract.js docs/local-installation.md and docs/api.md.
