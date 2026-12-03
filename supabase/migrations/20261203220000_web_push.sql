-- Web push notifications ("you have a match") for people who allow them.
-- A subscription is a browser push endpoint plus its two encryption keys. It identifies a browser,
-- not a person, and is deleted with the account, when the user turns notifications off, or when
-- the push service reports it gone.

create table public.push_subscriptions (
  endpoint   text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id    uuid not null references auth.users on delete cascade,
  p256dh     text not null check (char_length(p256dh) between 20 and 200),
  auth       text not null check (char_length(auth) between 8 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;

create table public.push_outbox (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  kind        text not null,
  dedupe_key  text not null unique,
  status      text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts    int not null default 0,
  claimed_at  timestamptz,
  created_at  timestamptz not null default now()
);
alter table public.push_outbox enable row level security;
revoke all on public.push_outbox from public, anon, authenticated;

create function app_private.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  if p_endpoint is null or p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000
     or coalesce(char_length(p_p256dh), 0) not between 20 and 200
     or coalesce(char_length(p_auth), 0) not between 8 and 100 then
    perform app_private.fail('invalid_input');
  end if;
  -- A browser belongs to whoever is signed in on it now.
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, u, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- Keep the list short: the five most recent browsers per account.
  delete from public.push_subscriptions s
  where s.user_id = u and s.endpoint not in (
    select endpoint from public.push_subscriptions where user_id = u order by created_at desc limit 5);
end $$;

create function app_private.delete_push_subscription(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = app_private.uid();
end $$;

-- notify() now also queues a push when the person has a subscription and is discoverable.
create or replace function app_private.notify(u uuid, k text, m uuid, d text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, kind, match_id, dedupe_key) values (u, k, m, d)
  on conflict (user_id, dedupe_key) do nothing;
  if exists (select 1 from public.notification_preferences n join public.profiles p using (user_id)
             where n.user_id = u and n.email_alerts and p.discoverable) then
    insert into public.notification_outbox (user_id, kind, dedupe_key) values (u, k, d || ':' || u::text)
    on conflict (dedupe_key) do nothing;
  end if;
  if exists (select 1 from public.push_subscriptions s join public.profiles p using (user_id)
             where s.user_id = u and p.discoverable) then
    insert into public.push_outbox (user_id, kind, dedupe_key) values (u, k, d || ':' || u::text)
    on conflict (dedupe_key) do nothing;
  end if;
end $$;

-- Worker side (service role only): claim queued pushes with their subscriptions.
create function app_private.claim_push(p_batch int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare rows jsonb;
begin
  update public.push_outbox set status = 'pending'
  where status = 'sending' and claimed_at < now() - interval '10 minutes' and attempts < 3;
  with picked as (
    select id from public.push_outbox
    where status = 'pending' and attempts < 3
    order by created_at limit least(greatest(coalesce(p_batch, 0), 0), 50)
    for update skip locked
  ), claimed as (
    update public.push_outbox q set status = 'sending', attempts = attempts + 1, claimed_at = now()
    from picked where q.id = picked.id returning q.id, q.user_id, q.kind
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', c.kind,
    'subscriptions', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
                      from public.push_subscriptions s where s.user_id = c.user_id)
  )), '[]'::jsonb) into rows from claimed c;
  return rows;
end $$;

create function app_private.complete_push(p_id uuid, p_ok boolean, p_gone text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_gone is not null and cardinality(p_gone) > 0 then
    delete from public.push_subscriptions where endpoint = any (p_gone);
  end if;
  update public.push_outbox
  set status = case when p_ok then 'sent' when attempts >= 3 then 'failed' else 'pending' end
  where id = p_id;
  delete from public.push_outbox where status in ('sent', 'failed') and created_at < now() - interval '30 days';
end $$;

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language sql security invoker set search_path = '' as $$ select app_private.save_push_subscription($1, $2, $3) $$;
create function public.delete_push_subscription(p_endpoint text)
returns void language sql security invoker set search_path = '' as $$ select app_private.delete_push_subscription($1) $$;
create function public.claim_push(p_batch int)
returns jsonb language sql security invoker set search_path = '' as $$ select app_private.claim_push($1) $$;
create function public.complete_push(p_id uuid, p_ok boolean, p_gone text[])
returns void language sql security invoker set search_path = '' as $$ select app_private.complete_push($1, $2, $3) $$;

revoke all on function app_private.save_push_subscription(text, text, text) from public, anon, authenticated, service_role;
revoke all on function app_private.delete_push_subscription(text) from public, anon, authenticated, service_role;
revoke all on function app_private.claim_push(int) from public, anon, authenticated, service_role;
revoke all on function app_private.complete_push(uuid, boolean, text[]) from public, anon, authenticated, service_role;
revoke all on function app_private.notify(uuid, text, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.save_push_subscription(text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.delete_push_subscription(text) from public, anon, authenticated, service_role;
revoke all on function public.claim_push(int) from public, anon, authenticated, service_role;
revoke all on function public.complete_push(uuid, boolean, text[]) from public, anon, authenticated, service_role;

grant execute on function app_private.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function app_private.delete_push_subscription(text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;
grant execute on function app_private.claim_push(int) to service_role;
grant execute on function public.claim_push(int) to service_role;
grant execute on function app_private.complete_push(uuid, boolean, text[]) to service_role;
grant execute on function public.complete_push(uuid, boolean, text[]) to service_role;
