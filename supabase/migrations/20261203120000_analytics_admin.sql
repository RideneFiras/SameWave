-- Aggregate traffic analytics and the founder dashboard.
--
-- Privacy rules for this file:
--  * traffic_daily holds counters only: no user id, IP, user agent, cookie or session id.
--  * Region is the browser's IANA time zone (for example Europe/Paris), not a location lookup.
--  * Bots are filtered in the browser before track_visit is called (no JS, webdriver, bot user agents).
--  * Every admin function checks app_private.admins before returning anything.

create table public.traffic_daily (
  day      date   not null default current_date,
  source   text   not null,
  medium   text   not null default '',
  campaign text   not null default '',
  device   text   not null check (device in ('phone', 'tablet', 'desktop')),
  region   text   not null,
  visits   bigint not null default 0 check (visits >= 0),
  primary key (day, source, medium, campaign, device, region)
);
alter table public.traffic_daily enable row level security;
revoke all on public.traffic_daily from public, anon, authenticated;

-- Lower-case slug or a fallback, so callers cannot write arbitrary text into the dashboard.
create function app_private.slug(p text, fallback text) returns text
language sql immutable set search_path = '' as $$
  select case
    when p is null or btrim(p) = '' then fallback
    when lower(btrim(p)) ~ '^[a-z0-9][a-z0-9._-]{0,39}$' then lower(btrim(p))
    else 'other'
  end
$$;

create function app_private.track_visit(
  p_source text, p_medium text, p_campaign text, p_device text, p_region text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_device text := case when p_device in ('phone', 'tablet', 'desktop') then p_device else 'desktop' end;
  v_region text := case
    when p_region ~ '^[A-Za-z]+(/[A-Za-z0-9_+-]+){1,2}$' and char_length(p_region) <= 48 then p_region
    else 'Unknown'
  end;
begin
  insert into public.traffic_daily as t (day, source, medium, campaign, device, region, visits)
  values (
    current_date,
    app_private.slug(p_source, 'direct'),
    app_private.slug(p_medium, ''),
    app_private.slug(p_campaign, ''),
    v_device,
    v_region,
    1
  )
  on conflict (day, source, medium, campaign, device, region)
  do update set visits = t.visits + 1;

  perform app_private.bump('visit');
end $$;

create function app_private.require_admin() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from app_private.admins where user_id = app_private.uid()) then
    perform app_private.fail('not_allowed');
  end if;
end $$;

create function app_private.admin_overview(p_days int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
  v_from date := current_date - (v_days - 1);
  v_prev_from date := current_date - (2 * v_days - 1);
begin
  perform app_private.require_admin();

  return jsonb_build_object(
    'generatedAt', now(),
    'days', v_days,
    'totals', jsonb_build_object(
      'visits', (select coalesce(sum(visits), 0) from public.traffic_daily where day >= v_from),
      'visitsPrevious', (select coalesce(sum(visits), 0) from public.traffic_daily where day >= v_prev_from and day < v_from),
      'signups', (select coalesce(sum(count), 0) from public.funnel_daily where event = 'signup' and day >= v_from),
      'shares', (select coalesce(sum(count), 0) from public.funnel_daily where event = 'share' and day >= v_from),
      'accounts', (select count(*) from auth.users),
      'profiles', (select count(*) from public.profiles),
      'searchable', (select count(*) from public.profiles where app_private.searchable(user_id)),
      'withMatch', (select count(*) from public.profiles where app_private.searchable(user_id) and first_match_at is not null),
      'matches', (select count(*) from public.matches where status = 'active'),
      'requests', (select count(*) from public.connection_requests where created_at >= v_from),
      'connections', (select count(*) from public.connection_requests where status = 'accepted' and created_at >= v_from),
      'openReports', (select count(*) from public.reports where status = 'open')
    ),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d::date,
        'visits', coalesce((select sum(visits) from public.traffic_daily t where t.day = d::date), 0),
        'signups', coalesce((select sum(count) from public.funnel_daily f where f.day = d::date and f.event = 'signup'), 0)
      ) order by d), '[]'::jsonb)
      from generate_series(v_from, current_date, interval '1 day') d
    ),
    'sources', (
      select coalesce(jsonb_agg(jsonb_build_object('name', source, 'visits', n) order by n desc), '[]'::jsonb)
      from (select source, sum(visits) n from public.traffic_daily where day >= v_from
            group by source order by n desc limit 10) s
    ),
    'campaigns', (
      select coalesce(jsonb_agg(jsonb_build_object('name', source || ' / ' || campaign, 'visits', n) order by n desc), '[]'::jsonb)
      from (select source, campaign, sum(visits) n from public.traffic_daily where day >= v_from and campaign <> ''
            group by source, campaign order by n desc limit 10) c
    ),
    'devices', (
      select coalesce(jsonb_agg(jsonb_build_object('name', device, 'visits', n) order by n desc), '[]'::jsonb)
      from (select device, sum(visits) n from public.traffic_daily where day >= v_from group by device) d
    ),
    'regions', (
      select coalesce(jsonb_agg(jsonb_build_object('name', region, 'visits', n) order by n desc), '[]'::jsonb)
      from (select region, sum(visits) n from public.traffic_daily where day >= v_from
            group by region order by n desc limit 12) r
    )
  );
end $$;

-- Open reports for moderation. The reported account is shown as a short stable reference only.
create function app_private.admin_reports() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id,
      'createdAt', r.created_at,
      'reason', r.reason,
      'details', r.details,
      'reportedRef', case when r.reported is null then null else left(md5(r.reported::text), 6) end,
      'reportedGone', r.reported is null,
      'reportsAgainst', case when r.reported is null then 0
        else (select count(*) from public.reports x where x.reported = r.reported) end
    ) order by r.created_at desc), '[]'::jsonb)
    from public.reports r
    where r.status = 'open'
  );
end $$;

-- 'dismiss' closes the report. 'pause' also switches the reported listener's discovery off,
-- a reversible step; deleting an account stays a manual procedure (OPERATIONS.md).
create function app_private.admin_resolve_report(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_reported uuid;
begin
  perform app_private.require_admin();
  if p_action is null or p_action not in ('dismiss', 'pause') then
    perform app_private.fail('invalid_input');
  end if;

  update public.reports set status = 'closed'
  where id = p_id and status = 'open'
  returning reported into v_reported;
  if not found then
    perform app_private.fail('not_available');
  end if;

  if p_action = 'pause' and v_reported is not null then
    update public.profiles set discoverable = false, updated_at = now() where user_id = v_reported;
  end if;
end $$;

-- API surface, same pattern as the earlier migrations: thin invoker wrappers in public.
create function public.track_visit(p_source text, p_medium text, p_campaign text, p_device text, p_region text)
returns void language sql security invoker set search_path = '' as
$$ select app_private.track_visit($1, $2, $3, $4, $5) $$;
create function public.admin_overview(p_days int)
returns jsonb language sql security invoker set search_path = '' as
$$ select app_private.admin_overview($1) $$;
create function public.admin_reports()
returns jsonb language sql security invoker set search_path = '' as
$$ select app_private.admin_reports() $$;
create function public.admin_resolve_report(p_id uuid, p_action text)
returns void language sql security invoker set search_path = '' as
$$ select app_private.admin_resolve_report($1, $2) $$;

revoke all on function app_private.slug(text, text) from public, anon, authenticated, service_role;
revoke all on function app_private.require_admin() from public, anon, authenticated, service_role;
revoke all on function app_private.track_visit(text, text, text, text, text) from public, anon, authenticated, service_role;
revoke all on function app_private.admin_overview(int) from public, anon, authenticated, service_role;
revoke all on function app_private.admin_reports() from public, anon, authenticated, service_role;
revoke all on function app_private.admin_resolve_report(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.track_visit(text, text, text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.admin_overview(int) from public, anon, authenticated, service_role;
revoke all on function public.admin_reports() from public, anon, authenticated, service_role;
revoke all on function public.admin_resolve_report(uuid, text) from public, anon, authenticated, service_role;

grant execute on function app_private.track_visit(text, text, text, text, text) to anon, authenticated;
grant execute on function public.track_visit(text, text, text, text, text) to anon, authenticated;
grant execute on function app_private.admin_overview(int) to authenticated;
grant execute on function public.admin_overview(int) to authenticated;
grant execute on function app_private.admin_reports() to authenticated;
grant execute on function public.admin_reports() to authenticated;
grant execute on function app_private.admin_resolve_report(uuid, text) to authenticated;
grant execute on function public.admin_resolve_report(uuid, text) to authenticated;
