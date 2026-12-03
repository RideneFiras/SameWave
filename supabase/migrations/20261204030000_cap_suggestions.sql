-- Show every real match (dashboard_threshold and up), but only enough weak suggestions
-- (suggest_threshold to dashboard_threshold) to fill a list of five, so suggestions never bury matches.
do $$
declare def text; before text;
begin
  select pg_get_functiondef('app_private.get_matches()'::regprocedure) into def;
  before := def;
  def := replace(def, $a$m.score>=(app_private.cfg('suggest_threshold'))::int)$a$,
    $b$(m.score>=(app_private.cfg('dashboard_threshold'))::int or (m.score>=(app_private.cfg('suggest_threshold'))::int and m.id in (select m2.id from public.matches m2 where u in (m2.user_a,m2.user_b) and m2.status='active' and m2.score>=(app_private.cfg('suggest_threshold'))::int and not app_private.blocked(m2.user_a,m2.user_b) order by m2.score desc, m2.id limit 5))))$b$);
  if def = before then raise exception 'visibility rule not found'; end if;
  execute def;
end $$;
