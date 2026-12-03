-- Dashboard: people and pairs at both tiers (a real match from dashboard_threshold, a suggestion from suggest_threshold).
do $$
declare def text; before text;
begin
  select pg_get_functiondef('app_private.admin_overview(integer)'::regprocedure) into def;
  before := def;
  def := replace(def, $a$'notificationsOn', (select count(distinct user_id) from public.push_subscriptions),$a$,
    $b$'notificationsOn', (select count(distinct user_id) from public.push_subscriptions),
      'matchedPeople', (select count(distinct x.u) from (select user_a u from public.matches where status = 'active' and score >= (app_private.cfg('dashboard_threshold'))::int union all select user_b from public.matches where status = 'active' and score >= (app_private.cfg('dashboard_threshold'))::int) x),
      'matchedPairs', (select count(*) from public.matches where status = 'active' and score >= (app_private.cfg('dashboard_threshold'))::int),
      'suggestedPeople', (select count(distinct x.u) from (select user_a u from public.matches where status = 'active' and score >= (app_private.cfg('suggest_threshold'))::int union all select user_b from public.matches where status = 'active' and score >= (app_private.cfg('suggest_threshold'))::int) x),
      'suggestedPairs', (select count(*) from public.matches where status = 'active' and score >= (app_private.cfg('suggest_threshold'))::int and score < (app_private.cfg('dashboard_threshold'))::int),$b$);
  if def = before then raise exception 'admin_overview totals not found'; end if;
  execute def;
end $$;
