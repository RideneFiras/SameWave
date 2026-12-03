-- Broader matching for a young pool. A pair is scored when it shares at least one artist or song,
-- or at least two genres (was: three artists or songs). The score formula is unchanged, so weak
-- overlaps simply score low. Scores from suggest_threshold (10) are shown as "a small overlap";
-- dashboard_threshold (25) is still what counts as a match; alerts stay at alert_threshold (40).
-- Mirrors src/lib/matching.ts (LIMITS.minSharedCore = 1, minSharedGenres = 2).

insert into app_private.config (key, value) values ('suggest_threshold', '10')
on conflict (key) do update set value = excluded.value;

do $$
declare def text; before text;
begin
  -- compute_match: eligibility
  select pg_get_functiondef('app_private.compute_match(uuid,uuid)'::regprocedure) into def;
  before := def;
  def := replace(def,
    $a$if core=0 or jsonb_array_length(a->'shared')+jsonb_array_length(t->'shared')<3 then return null; end if;$a$,
    $b$if core=0 or (jsonb_array_length(a->'shared')+jsonb_array_length(t->'shared')<1 and jsonb_array_length(g->'shared')<2) then return null; end if;$b$);
  if def = before then raise exception 'compute_match rule not found'; end if;
  execute def;

  -- process_match_jobs: candidate discovery now also looks at genres (artist or song = 2 points, genre = 1; need 2)
  select pg_get_functiondef('app_private.process_match_jobs(integer,uuid)'::regprocedure) into def;
  before := def;
  def := replace(def,
    $a$where mine.user_id=j.user_id and mine.kind in ('artist','track') and not app_private.blocked(mine.user_id,other.user_id)
 group by other.user_id having count(*)>=3$a$,
    $b$where mine.user_id=j.user_id and mine.kind in ('artist','track','genre') and not app_private.blocked(mine.user_id,other.user_id)
 group by other.user_id having sum(case when mine.kind='genre' then 1 else 2 end)>=2$b$);
  if def = before then raise exception 'candidate rule not found'; end if;
  execute def;

  -- get_matches: show suggestions too
  select pg_get_functiondef('app_private.get_matches()'::regprocedure) into def;
  before := def;
  def := replace(def, $a$m.score>=(app_private.cfg('dashboard_threshold'))::int)$a$, $b$m.score>=(app_private.cfg('suggest_threshold'))::int)$b$);
  if def = before then raise exception 'visibility rule not found'; end if;
  execute def;
end $$;

-- Re-run matching for everyone with a list so existing listeners get the new suggestions.
insert into app_private.match_jobs (user_id)
select distinct user_id from public.music_items
on conflict (user_id) do update set enqueued_at = now(), cursor_count = null, cursor_user = null, attempts = 0, locked_at = null;
