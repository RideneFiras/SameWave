# Operations

How to run Samewave once it is live. Everything here is done by the founder in the Supabase dashboard (SQL editor) and the `/admin` page. There is no in-app moderation console yet; the procedures below are the tool.

Rule for all of it: look at the minimum personal data needed, never copy user data into chats, tickets, AI tools or spreadsheets, and never log emails or music lists.

## Daily, during launch week

1. Open `/admin`. Watch:
   - **Sign-ups vs profiles completed.** A large gap means onboarding or the music step is losing people.
   - **Match coverage** (searchable profiles with at least one match). This is the cold-start number. Below about 20% after the first few hundred profiles, concentrate promotion on fewer, tighter communities rather than more.
   - **Requests accepted / sent.**
   - **Hit the free limit.** Input for MONETIZATION.md. Do not act on it during launch.
2. Reports queue (below).
3. Email health: Resend dashboard for bounces and complaints; and

```sql
select status, count(*) from public.notification_outbox group by 1;
select count(*) from public.notification_outbox where status = 'failed' and created_at > now() - interval '1 day';
```

4. Capacity: Supabase dashboard > Usage (database size, monthly users, egress).

## Moderation

Reports are stored and nothing happens automatically.

```sql
-- Open reports, newest first. Shows ids and the reporter's words only.
select id, created_at, reason, details, reporter, reported from public.reports order by created_at desc limit 50;

-- How many distinct people reported the same account
select reported, count(distinct reporter) from public.reports group by 1 order by 2 desc;
```

After acting, mark the row: `update public.reports set status = 'closed' where id = '<id>';`

Guidelines:

- **Suspected under 18:** remove the account. Do not ask for identity documents.
- **Harassment, threats, sexual content sent without invitation, impersonation, spam:** remove on credible evidence. A single report with specific details is enough for removal when the risk is to a person; repeated vague reports are a reason to look, not proof.
- **Aim to act within 24 hours** during launch, and tell reporters nothing about the outcome beyond the in-app acknowledgement (they are anonymous to each other; keep it that way).
- Anything suggesting immediate danger to a person: preserve the report row, remove the account's access, and consider contacting the relevant authorities. Get legal advice before disclosing any user data to anyone.

Remove an account (cascades to the profile, list, contact, matches, requests, grants):

```sql
-- Authentication > Users > Delete user in the dashboard does the same.
delete from auth.users where id = '<user id>';
```

There is no ban list by email yet. A removed person can sign up again with another address; note the pattern and remove again. If this becomes common, add a blocked-email table and check it in `ensure_user` (backlog).

## Users asking for their data or deletion

Both are self-service in Settings (download as JSON, delete account). If someone writes instead and cannot sign in: verify they control the address by replying to it, then delete the `auth.users` row as above. Keep a private note of the date and the request, not the data.

## Incidents

| Symptom | First action |
| --- | --- |
| Sign-in codes not arriving | Resend dashboard (quota 100/day, domain status). Supabase Auth logs. The app tells users to wait and retry. |
| Matches not appearing | `select * from cron.job_run_details order by start_time desc limit 10;` and `select count(*) from app_private.match_jobs;`. Saving a list also runs matching inline for that user, so cron is only the safety net. |
| Emails sent twice or to the wrong people | `select cron.unschedule('samewave-send-notifications');` first, investigate after. Outbox rows have a unique dedupe key per recipient and match. |
| Project paused (free plan, a week of inactivity) | Restore in the dashboard. Consider a weekly visit or upgrading. |
| Database near 500 MB | `select relname, pg_size_pretty(pg_total_relation_size(relid)) from pg_catalog.pg_statio_user_tables order by pg_total_relation_size(relid) desc;` Old `notification_outbox`, `rate_events` and stale `matches` rows are the first to prune. |
| Suspected data exposure | Take the site down (Pages), rotate the Supabase secret key and `CRON_SECRET`, write down what happened and when. GDPR Art. 33 sets a 72-hour clock for notifying the authority where it applies; see LEGAL_CHECKLIST.md. |

## Routine

- Weekly: `npx supabase db dump --remote -f backup-<date>.sql` to private storage (the free plan has no backups). The dump contains personal data: encrypt it and delete old copies.
- Monthly: `npm audit`, `npx supabase db advisors --type security --remote`, rotate `CRON_SECRET`.
- Housekeeping SQL (safe to run any time):

```sql
delete from app_private.rate_events where at < now() - interval '7 days';
delete from public.notification_outbox where created_at < now() - interval '30 days';
```

## Secrets

| Secret | Lives in | Never in |
| --- | --- | --- |
| Supabase secret key | Supabase (functions get it automatically) | the site build, git, chat |
| `CRON_SECRET` | Supabase function secrets + Vault | git |
| `RESEND_API_KEY` | Supabase function secrets, Supabase SMTP settings | git, the site build |
| Database password | Password manager | anywhere else |

The site build contains only the publishable key and the project URL, both public by design. `src/lib/backend/index.ts` refuses to start if a secret-looking key is put in the browser build.

## Known limitations

- The SQL in `supabase/migrations/` is dense (written compactly by a delegated agent, then reviewed and tested). It is covered by 19 integration tests; reformat it before the next substantial change.
- Outbox completion cannot tell a late completion from a reclaimed lease. Worst case is one duplicate alert email after a worker stall longer than the lease.
- No per-source attribution in the funnel: UTM values are in the URL only. Space launch posts apart to read their effect.
- Request/match updates appear on page load or when the tab regains focus; there is no live push.
- Rate limits and credit rules are enforced in SQL; the demo backend imitates them and is not a security boundary.
