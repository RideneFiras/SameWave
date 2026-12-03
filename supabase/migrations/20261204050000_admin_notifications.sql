-- Dashboard: how many listeners have phone notifications on, and on how many devices.
do $$
declare def text; before text;
begin
  select pg_get_functiondef('app_private.admin_overview(integer)'::regprocedure) into def;
  before := def;
  def := replace(def, $a$'openReports', (select count(*) from public.reports where status = 'open')$a$,
    $b$'openReports', (select count(*) from public.reports where status = 'open'),
      'notificationsOn', (select count(distinct user_id) from public.push_subscriptions),
      'notificationDevices', (select count(*) from public.push_subscriptions),
      'pushesSent', (select count(*) from public.push_outbox where status = 'sent' and created_at >= v_from)$b$);
  if def = before then raise exception 'admin_overview totals not found'; end if;
  execute def;
end $$;
