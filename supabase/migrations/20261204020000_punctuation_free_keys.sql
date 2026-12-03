-- Comparison keys ignore punctuation and a trailing "..." (titles cut off on Wrapped cards), so
-- "Good Luck, Babe!" = "good luck babe" and "C=Pop" = "C-Pop". Names made only of symbols keep them.
-- Mirrors compareKey in src/lib/normalize.ts; tests/fixtures/normalize.json is the shared contract.

create or replace function app_private.compare_key(t text) returns text
language sql immutable set search_path = '' as $f$
  select case when s = '' then k else s end
  from (select k, regexp_replace(regexp_replace(k, '(\.\.\.|…)+$', ''), '[],.!?''"(){}:;_/*#@%^~`|<>=…·[-]', '', 'g') as s
        from (select replace(app_private.normalize_text(t), ' ', '') as k) a) b
$f$;

-- Re-key what is already saved. If two entries of one list now collapse to the same key,
-- keep the higher-ranked one.
delete from public.music_items m
using public.music_items keep
where keep.user_id = m.user_id and keep.kind = m.kind and keep.rank < m.rank
  and (case when keep.kind = 'track' then app_private.track_key(keep.display, keep.artist_display) else app_private.compare_key(keep.display) end)
    = (case when m.kind = 'track' then app_private.track_key(m.display, m.artist_display) else app_private.compare_key(m.display) end);

update public.music_items
set norm = case when kind = 'track' then app_private.track_key(display, artist_display) else app_private.compare_key(display) end;

insert into app_private.match_jobs (user_id)
select distinct user_id from public.music_items
on conflict (user_id) do update set enqueued_at = now(), cursor_count = null, cursor_user = null, attempts = 0, locked_at = null;
