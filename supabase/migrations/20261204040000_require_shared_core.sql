-- A suggestion needs a real link: at least one shared artist or song. Shared genres still add to the
-- score, but genres alone never create a match or a suggestion.
do $$
declare def text; before text;
begin
  select pg_get_functiondef('app_private.compute_match(uuid,uuid)'::regprocedure) into def;
  before := def;
  def := replace(def,
    $a$if core=0 or (jsonb_array_length(a->'shared')+jsonb_array_length(t->'shared')<1 and jsonb_array_length(g->'shared')<2) then return null; end if;$a$,
    $b$if core=0 or jsonb_array_length(a->'shared')+jsonb_array_length(t->'shared')<1 then return null; end if;$b$);
  if def = before then raise exception 'compute_match rule not found'; end if;
  execute def;

  select pg_get_functiondef('app_private.process_match_jobs(integer,uuid)'::regprocedure) into def;
  before := def;
  def := replace(def,
    $a$group by other.user_id having sum(case when mine.kind='genre' then 1 else 2 end)>=2$a$,
    $b$group by other.user_id having count(*) filter (where mine.kind in ('artist','track'))>=1$b$);
  if def = before then raise exception 'candidate rule not found'; end if;
  execute def;
end $$;

-- Pairs that only shared genres disappear on the next run.
update public.matches set status = 'stale', updated_at = now()
where status = 'active'
  and jsonb_array_length(coalesce(evidence_a->'artists'->'shared', '[]')) + jsonb_array_length(coalesce(evidence_a->'tracks'->'shared', '[]')) = 0
  and not exists (select 1 from public.connection_requests r where r.match_id = matches.id);
