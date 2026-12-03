-- Send pushes the moment they are queued instead of polling every minute.
-- A statement-level trigger on push_outbox calls the send-push Edge Function once per insert
-- statement through pg_net (asynchronous: the insert never waits for the HTTP call).
-- A slow sweep every 15 minutes retries anything a push service rejected temporarily.
-- Locally (no pg_net, no vault secret) the trigger does nothing.

create function app_private.kick_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare secret text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net') then return null; end if;
  begin
    execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'samewave_push_secret' $q$ into secret;
  exception when others then
    return null;
  end;
  if secret is null then return null; end if;
  execute $q$ select net.http_post(
      url := 'https://dgeutoceojqqsyshklsl.supabase.co/functions/v1/send-push',
      headers := jsonb_build_object('x-cron-secret', $1),
      timeout_milliseconds := 10000) $q$ using secret;
  return null;
exception when others then
  -- Notifications must never break matching or requests.
  return null;
end $$;
revoke all on function app_private.kick_push() from public, anon, authenticated, service_role;

create trigger push_outbox_kick
after insert on public.push_outbox
for each statement execute function app_private.kick_push();

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $q$ select cron.alter_job(jobid, schedule := '*/15 * * * *')
                from cron.job where jobname = 'samewave-send-push' $q$;
  end if;
end $$;
