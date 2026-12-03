# Deployment

Steps 1 and 4 were carried out on 2026-12-03 (see STATUS.md); steps 2, 3, 5 and 6 are open. Every step below changes something outside this machine and needs the founder's go-ahead (see HANDOFF.md). Target: Supabase (database, auth, Edge Function) + Cloudflare Pages (static site) + Resend (email), all on free tiers.

Free-tier limits that matter (read 2026-12-02, sources in `docs/research/infrastructure-and-legal.md`): Supabase 500 MB database, 50,000 monthly users, project pauses after one week without activity, no automatic backups. Resend 100 emails/day, 3,000/month. Supabase custom SMTP starts at 30 auth emails/hour: this is the ceiling on sign-ups per hour at launch.

## 0. Before you start

- A domain you control (needed for email and for a stable site address).
- Decide the Supabase region. It cannot be changed later. An EU region (for example `eu-central-1` Frankfurt) is the conservative choice for European users.
- The gates in LEGAL_CHECKLIST.md are the founder's call. Deployment to a private URL for testing does not require them; inviting the public does.

## 1. Supabase project

```bash
npx supabase login
npx supabase projects create samewave --region eu-central-1     # prompts for org and database password
npx supabase link --project-ref <ref>
```

In the dashboard, before pushing migrations:

1. **Database > Extensions:** enable `pg_cron` and `pg_net`. The last migration schedules matching and request expiry only if `pg_cron` already exists.
2. **Project Settings > Data API:** confirm new tables are not exposed automatically (the migrations grant access explicitly).

Then:

```bash
npx supabase db push --remote --dry-run     # review
npx supabase db push --remote
```

Check: `select jobname from cron.job;` should list `samewave-match-jobs` and `samewave-request-expiry`. If it is empty (extension enabled too late), run the two `cron.schedule` statements at the end of `supabase/migrations/20261202201937_account_admin.sql` by hand.

## 2. Email (Resend + Supabase Auth)

1. Create a Resend account, add the domain, publish the SPF/DKIM/MX records it shows, wait for "verified".
2. Create one API key with sending access only.
3. **Supabase > Authentication > Emails > SMTP settings:** enable custom SMTP with Resend (`smtp.resend.com`, port 465, user `resend`, password = the API key), sender such as `signin@<domain>`. Supabase's built-in mailer is not usable for real users.
4. **Authentication > Emails > Templates:** paste `supabase/templates/sign_in.html` into both "Magic Link" and "Confirm signup", subject "Your Samewave sign-in code". The template must keep `{{ .Token }}`: the app signs people in with the six-digit code.
5. **Authentication > URL configuration:** Site URL `https://<domain>`, redirect URL `https://<domain>/auth/callback`.
6. **Authentication > Sign In / Providers:** email enabled, "Confirm email" off (the code is the confirmation), OTP length 6, expiry 3600 s. Leave phone and anonymous sign-in off.

Google sign-in is optional and off. To enable later: create a Google OAuth web client with redirect `https://<ref>.supabase.co/auth/v1/callback`, enable the provider in Supabase, build the site with `VITE_GOOGLE_AUTH=1`.

## 3. Notification worker

```bash
npx supabase secrets set CRON_SECRET=<long random string> APP_URL=https://<domain> \
  RESEND_API_KEY=<key> EMAIL_FROM="Samewave <alerts@<domain>>"
npx supabase functions deploy send-notifications --no-verify-jwt
```

The function refuses any request without the `x-cron-secret` header. Without `RESEND_API_KEY` it runs in capture mode: rows are marked sent and no email leaves. Useful for a dry run.

Schedule it (SQL editor; store the secret in Vault rather than in the job text):

```sql
select vault.create_secret('<same CRON_SECRET>', 'samewave_cron_secret');
select cron.schedule('samewave-send-notifications', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/send-notifications',
    headers := jsonb_build_object('x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'samewave_cron_secret'))
  );
$$);
```

## 4. Site (Cloudflare Pages)

Build locally with the production values. Only the publishable key goes into the build; it is designed to be public and is restricted by row-level security.

```bash
# .env.production.local (not committed)
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_CONTACT_EMAIL=<public contact address>

npm run build            # writes dist/, including dist/_headers with a CSP that allows only this Supabase project
npx wrangler login
npx wrangler pages project create getsamewave --production-branch main --force   # --force = classic Pages; needed once
npx wrangler pages deploy dist --project-name samewave
```

Then attach the custom domain in the Pages dashboard. Single-page routing works without extra configuration because there is no top-level `404.html`. Check the response headers on the live site: `Content-Security-Policy` must list your Supabase origin in `connect-src`.

`public/robots.txt` allows only the landing page to be indexed.

## 5. Make yourself admin

Sign up on the live site once, then in the SQL editor:

```sql
insert into app_private.admins(user_id) select id from auth.users where email = '<your sign-in email>';
```

`/admin` now shows the aggregate funnel for that account only.

## 6. Smoke test on production

1. Sign up with two addresses you own. Codes arrive within a minute.
2. Give both similar lists (five artists, five songs). The second account sees a match immediately; the first on reload, or within five minutes by cron.
3. Send a request, accept it, revoke sharing, block. Check `/admin`.
4. Turn on email alerts for one account, create a strong match (score 60 or more) from the other, confirm one email arrives and its unsubscribe link works.
5. Delete both accounts in settings. Confirm `select count(*) from auth.users;` drops accordingly.

## Rollback

- Site: Cloudflare Pages keeps every deployment; roll back in the dashboard.
- Database: migrations are forward-only and the free plan has no automatic backups. Before any later schema change, export with `npx supabase db dump --remote -f backup.sql` and store it somewhere private.
- Emergency stop: `select cron.unschedule('samewave-send-notifications');` stops emails; setting the Pages project to a maintenance deployment stops sign-ups.

## Configuration switches (SQL, `app_private.config`)

| Key | Default | Meaning |
| --- | --- | --- |
| `dashboard_threshold` | 35 | Minimum score for a match to be shown |
| `alert_threshold` | 60 | Minimum score for a notification/email |
| `free_limit` | 5 | Free accepted outgoing connections |
| `unlimited_launch_mode` | false | Founder-approved temporary removal of the limit |
| `premium_enabled` | false | Reserved; no payment code exists |
| `request_expiry_days` | 7 | |
| `music_edits_per_hour`, `requests_per_day` | 10, 20 | Rate limits |

Example: `update app_private.config set value = 'true' where key = 'unlimited_launch_mode';`
