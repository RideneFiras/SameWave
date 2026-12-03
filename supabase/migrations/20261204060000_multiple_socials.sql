-- Several socials per listener, shared one platform at a time, and "ask for their <platform>".
--
-- Sharing fields gain 'social:<platform>' entries. The old 'social' field still means "all my socials"
-- so existing grants keep working. A social is only ever revealed through a grant the owner made;
-- an ask never reveals whether the other person has that platform.

-- 1. One row per platform.
alter table public.private_contacts drop constraint private_contacts_pkey;
alter table public.private_contacts add primary key (user_id, platform);
alter table public.private_contacts drop constraint private_contacts_platform_check;
alter table public.private_contacts add constraint private_contacts_platform_check
  check (platform in ('instagram', 'x', 'tiktok', 'snapchat', 'discord', 'lastfm', 'other'));

create function app_private.share_vocab() returns text[] language sql immutable set search_path = '' as $$
  select array['nickname', 'social', 'top_lists',
    'social:instagram', 'social:x', 'social:tiktok', 'social:snapchat', 'social:discord', 'social:lastfm', 'social:other']
$$;
revoke all on function app_private.share_vocab() from public, anon, authenticated, service_role;

alter table public.connection_requests drop constraint connection_requests_offered_fields_check;
alter table public.connection_requests add constraint connection_requests_offered_fields_check
  check (cardinality(offered_fields) > 0 and offered_fields <@ app_private.share_vocab() and 'nickname' = any (offered_fields));
alter table public.sharing_grants drop constraint sharing_grants_fields_check;
alter table public.sharing_grants add constraint sharing_grants_fields_check check (fields <@ app_private.share_vocab());

-- 2. Field validation: each named platform must exist for this user.
create or replace function app_private.fields(u uuid, f text[], allow_empty boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare x text;
begin
  if f is null or array_position(f, null) is not null or not (f <@ app_private.share_vocab())
     or (not allow_empty and (cardinality(f) = 0 or not ('nickname' = any (f))))
     or (cardinality(f) > 0 and not ('nickname' = any (f))) then
    perform app_private.fail('invalid_input');
  end if;
  if 'social' = any (f) and not exists (select 1 from public.private_contacts where user_id = u) then
    perform app_private.fail('invalid_input');
  end if;
  foreach x in array f loop
    if x like 'social:%' and not exists (
      select 1 from public.private_contacts where user_id = u and platform = substr(x, 8)) then
      perform app_private.fail('invalid_input');
    end if;
  end loop;
end $$;

-- 3. Save or remove one platform (null platform removes all).
create or replace function app_private.save_contact(p_platform text, p_handle text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  if p_platform is null then
    delete from public.private_contacts where user_id = u;
  elsif p_handle is null or btrim(p_handle) = '' then
    delete from public.private_contacts where user_id = u and platform = p_platform;
  else
    if p_platform not in ('instagram', 'x', 'tiktok', 'snapchat', 'discord', 'lastfm', 'other')
       or char_length(btrim(p_handle)) not between 1 and 60 then
      perform app_private.fail('invalid_input');
    end if;
    insert into public.private_contacts (user_id, platform, handle) values (u, p_platform, btrim(p_handle))
    on conflict (user_id, platform) do update set handle = excluded.handle;
  end if;
  -- A removed platform can no longer be shown through an existing grant.
  update public.sharing_grants g set fields = array(
      select x from unnest(g.fields) x
      where x not like 'social:%' or exists (select 1 from public.private_contacts c where c.user_id = u and c.platform = substr(x, 8)))
  where g.owner = u;
end $$;

-- 4. get_me: keep 'contact' (first social) for older clients, add 'socials'.
do $$
declare def text;
begin
  select pg_get_functiondef('app_private.get_me()'::regprocedure) into def;
  def := replace(def,
    $a$'contact',(select jsonb_build_object('platform',platform,'handle',handle) from public.private_contacts where user_id=u)$a$,
    $b$'contact',(select jsonb_build_object('platform',platform,'handle',handle) from public.private_contacts where user_id=u order by created_at, platform limit 1),'socials',(select coalesce(jsonb_agg(jsonb_build_object('platform',platform,'handle',handle) order by created_at, platform),'[]'::jsonb) from public.private_contacts where user_id=u)$b$);
  if position('''socials''' in def) = 0 then raise exception 'get_me contact expression not found'; end if;
  execute def;
end $$;

-- 5. Asking for a platform.
create table public.social_asks (
  match_id   uuid not null references public.matches on delete cascade,
  asker      uuid not null references auth.users on delete cascade,
  platform   text not null check (platform in ('instagram', 'x', 'tiktok', 'snapchat', 'discord', 'lastfm', 'other')),
  created_at timestamptz not null default now(),
  primary key (match_id, asker, platform)
);
alter table public.social_asks enable row level security;
revoke all on public.social_asks from public, anon, authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('new_match', 'request_received', 'request_accepted', 'request_declined', 'request_expired', 'social_requested'));

create function app_private.ask_social(p_match_id uuid, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); m public.matches; other uuid;
begin
  if p_platform not in ('instagram', 'x', 'tiktok', 'snapchat', 'discord', 'lastfm', 'other') then
    perform app_private.fail('invalid_input');
  end if;
  select * into m from public.matches where id = p_match_id and u in (user_a, user_b);
  if not found or app_private.blocked(m.user_a, m.user_b)
     or not exists (select 1 from public.connection_requests where match_id = m.id and status = 'accepted') then
    perform app_private.fail('not_available');
  end if;
  other := case when m.user_a = u then m.user_b else m.user_a end;
  -- One ask per platform per connection; repeating is a no-op, so nobody can be spammed.
  insert into public.social_asks (match_id, asker, platform) values (m.id, u, p_platform) on conflict do nothing;
  if found then
    perform app_private.notify(other, 'social_requested', m.id, 'ask:' || m.id::text || ':' || p_platform);
  end if;
end $$;

-- 6. Connections: every shared social, plus asks in both directions.
create or replace function app_private.get_connections() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); result jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
      'matchId', m.id, 'score', m.score, 'connectedAt', r.resolved_at,
      'mine', coalesce(to_jsonb(mine.fields), '[]'::jsonb),
      'asksToMe', (select coalesce(jsonb_agg(a.platform order by a.created_at), '[]'::jsonb) from public.social_asks a where a.match_id = m.id and a.asker = p.user_id),
      'myAsks', (select coalesce(jsonb_agg(a.platform order by a.created_at), '[]'::jsonb) from public.social_asks a where a.match_id = m.id and a.asker = u),
      'theirs',
        (case when 'nickname' = any (theirs.fields) then jsonb_build_object('nickname', p.nickname) else '{}'::jsonb end) ||
        (select case when count(*) > 0 then jsonb_build_object(
            'socials', jsonb_agg(jsonb_build_object('platform', c.platform, 'handle', c.handle) order by c.created_at, c.platform),
            'social', (array_agg(jsonb_build_object('platform', c.platform, 'handle', c.handle) order by c.created_at, c.platform))[1])
          else '{}'::jsonb end
         from public.private_contacts c
         where c.user_id = p.user_id and theirs.fields is not null
           and ('social' = any (theirs.fields) or ('social:' || c.platform) = any (theirs.fields))) ||
        (case when 'top_lists' = any (theirs.fields) then jsonb_build_object('topLists', app_private.music(p.user_id, false)) else '{}'::jsonb end)
    ) order by r.resolved_at, m.id), '[]') into result
  from public.matches m
  join public.connection_requests r on r.match_id = m.id and r.status = 'accepted'
  join public.profiles p on p.user_id = case when m.user_a = u then m.user_b else m.user_a end
  left join public.sharing_grants mine on mine.match_id = m.id and mine.owner = u and mine.revoked_at is null
  left join public.sharing_grants theirs on theirs.match_id = m.id and theirs.owner = p.user_id and theirs.recipient = u and theirs.revoked_at is null
  where u in (m.user_a, m.user_b) and not app_private.blocked(m.user_a, m.user_b);
  return result;
end $$;

-- 7. API surface.
create function public.ask_social(p_match_id uuid, p_platform text)
returns void language sql security invoker set search_path = '' as $$ select app_private.ask_social($1, $2) $$;
revoke all on function app_private.ask_social(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.ask_social(uuid, text) from public, anon, authenticated, service_role;
grant execute on function app_private.ask_social(uuid, text) to authenticated;
grant execute on function public.ask_social(uuid, text) to authenticated;
revoke all on function app_private.fields(uuid, text[], boolean) from public, anon, authenticated, service_role;
