create function app_private.fail(code text) returns void language plpgsql set search_path='' as $$ begin raise exception using errcode='P0001',message=code; end $$;
create function app_private.uid() returns uuid language plpgsql stable security definer set search_path='' as $$ declare u uuid := (select auth.uid()); begin if u is null or not exists(select 1 from auth.users where id=u) then perform app_private.fail('not_authenticated'); end if; return u; end $$;
create function app_private.cfg(k text) returns jsonb language sql stable security definer set search_path='' as $$ select value from app_private.config where key=k $$;
create function app_private.bump(e text) returns void language sql security definer set search_path='' as $$ insert into public.funnel_daily(day,event,count) values(current_date,e,1) on conflict(day,event) do update set count=public.funnel_daily.count+1 $$;
create function app_private.clean_display(t text) returns text language sql immutable set search_path='' as $$ select btrim(regexp_replace(normalize(t,NFC),U&'[\0009-\000d\0020\00a0\1680\2000-\200a\2028\2029\202f\205f\3000\feff]+',' ','g')) $$;
create function app_private.normalize_text(t text) returns text language sql immutable set search_path='' as $$ select btrim(regexp_replace(translate(lower(regexp_replace(normalize(t,NFKD),U&'[\0300-\036f]','','g')),U&'\2018\2019\201b`\00b4\201c\201d\201f\2010\2011\2012\2013\2014\2212',U&'\0027\0027\0027\0027\0027"""------'),U&'[\0009-\000d\0020\00a0\1680\2000-\200a\2028\2029\202f\205f\3000\feff]+',' ','g')) $$;
create function app_private.strip_featuring(t text) returns text language sql immutable set search_path='' as $$ select btrim(regexp_replace(regexp_replace(t,'\s*[(\[]\s*(feat\.?|ft\.?|featuring|with)\s[^)\]]*[)\]]?','','gi'),'\s+(feat\.?|ft\.?|featuring)\s.*$','','i')) $$;
create function app_private.primary_artist(t text) returns text language plpgsql immutable set search_path='' as $$ declare a text[]; begin a:=regexp_split_to_array(regexp_replace(app_private.clean_display(t),'\s+(feat\.?|ft\.?|featuring)\s.*$','','i'),'\s*,\s*'); if cardinality(a)>1 and a[2] ~* '^the\s' then return a[1]||', '||a[2]; end if; return coalesce(a[1],''); end $$;
-- Comparison key: spaces removed so OCR spacing differences ("LilPeep") still match.
create function app_private.compare_key(t text) returns text language sql immutable set search_path='' as $$ select replace(app_private.normalize_text(t),' ','') $$;
create function app_private.track_key(title text,artist text) returns text language sql immutable set search_path='' as $$ select app_private.compare_key(app_private.strip_featuring(title))||'␟'||app_private.compare_key(app_private.primary_artist(artist)) $$;
create function app_private.searchable(u uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.music_items where user_id=u and kind in ('artist','track') group by kind having count(*)>=5) $$;
create function app_private.blocked(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.blocks where (blocker=a and blocked=b) or (blocker=b and blocked=a)) $$;
create function app_private.category(a uuid,b uuid,k text,minimum int) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d int; sim numeric; shared jsonb;
begin
 select least((select count(*) from public.music_items where user_id=a and kind=k),(select count(*) from public.music_items where user_id=b and kind=k)) into d;
 if d<minimum then return jsonb_build_object('similarity',null,'shared','[]'::jsonb,'depth',0); end if;
 with x as (select norm,rank,display,artist_display,1/(ln((rank+1)::numeric)/ln(2::numeric)) w from public.music_items where user_id=a and kind=k and rank<=d),
 y as (select norm,1/(ln((rank+1)::numeric)/ln(2::numeric)) w from public.music_items where user_id=b and kind=k and rank<=d)
 select coalesce(sum(least(coalesce(x.w,0),coalesce(y.w,0)))/nullif(sum(greatest(coalesce(x.w,0),coalesce(y.w,0))),0),0),
 coalesce(jsonb_agg(case when k='track' then x.display||' — '||x.artist_display else x.display end order by x.rank) filter(where x.norm is not null and y.norm is not null),'[]'::jsonb)
 into sim,shared from x full join y using(norm);
 return jsonb_build_object('similarity',sim,'shared',shared,'depth',d);
end $$;
create function app_private.compute_match(user_x uuid,user_y uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a jsonb; t jsonb; g jsonb; core int; w numeric:=0; total numeric:=0; score int; cap boolean; ev jsonb;
begin
 if not app_private.searchable(user_x) or not app_private.searchable(user_y) then return null; end if;
 a:=app_private.category(user_x,user_y,'artist',3); t:=app_private.category(user_x,user_y,'track',3); g:=app_private.category(user_x,user_y,'genre',1);
 core:=((a->>'similarity') is not null)::int+((t->>'similarity') is not null)::int;
 if core=0 or jsonb_array_length(a->'shared')+jsonb_array_length(t->'shared')<3 then return null; end if;
 if a->>'similarity' is not null then w:=w+0.45*(a->>'similarity')::numeric; total:=total+0.45; end if;
 if t->>'similarity' is not null then w:=w+0.4*(t->>'similarity')::numeric; total:=total+0.4; end if;
 if g->>'similarity' is not null then w:=w+0.15*(g->>'similarity')::numeric; total:=total+0.15; end if;
 score:=round(100*w/total); cap:=core=1 and score>80; if cap then score:=80; end if;
 ev:=jsonb_build_object('artists',jsonb_build_object('similarity',round((a->>'similarity')::numeric,3),'shared',a->'shared'),'tracks',jsonb_build_object('similarity',round((t->>'similarity')::numeric,3),'shared',t->'shared'),'genres',jsonb_build_object('similarity',round((g->>'similarity')::numeric,3),'shared',g->'shared'),'capped',cap,'comparedDepth',jsonb_build_object('artists',a->'depth','tracks',t->'depth','genres',g->'depth'));
 return jsonb_build_object('score',score,'evidence',ev);
end $$;
create function app_private.enqueue(u uuid) returns void language sql security definer set search_path='' as $$ insert into app_private.match_jobs(user_id) values(u) on conflict(user_id) do update set enqueued_at=now(),cursor_count=null,cursor_user=null $$;
-- Shared notification helper. Outbox dedupe is recipient scoped because its key is globally unique.
create function app_private.notify(u uuid,k text,m uuid,d text) returns void language plpgsql security definer set search_path='' as $$ begin
 insert into public.notifications(user_id,kind,match_id,dedupe_key) values(u,k,m,d) on conflict(user_id,dedupe_key) do nothing;
 if exists(select 1 from public.notification_preferences n join public.profiles p using(user_id) where n.user_id=u and n.email_alerts and p.discoverable) then
 insert into public.notification_outbox(user_id,kind,dedupe_key) values(u,k,d||':'||u::text) on conflict(dedupe_key) do nothing;
 end if;
end $$;
create function app_private.process_match_jobs(p_limit int default 20,p_only_user uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare j record; c record; r jsonb; s jsonb; a uuid; b uuid; m public.matches%rowtype; n int; last_count bigint; last_user uuid; fresh boolean;
begin
 for j in select * from app_private.match_jobs where (p_only_user is null or user_id=p_only_user) order by enqueued_at,user_id limit least(greatest(p_limit,0),20) for update skip locked loop
 begin
 update app_private.match_jobs set attempts=attempts+1,locked_at=now() where user_id=j.user_id;
 if not app_private.searchable(j.user_id) then
 -- A list edited below the minimum can no longer support its earlier matches.
 update public.matches m0 set status='stale',updated_at=now() where j.user_id in (m0.user_a,m0.user_b) and m0.status='active';
 delete from app_private.match_jobs where user_id=j.user_id; continue;
 end if;
 if not exists(select 1 from public.profiles where user_id=j.user_id and discoverable) then delete from app_private.match_jobs where user_id=j.user_id; continue; end if;
 -- Only existing pairs are inspected for staleness; candidate discovery is index driven.
 update public.matches m0 set status='stale',updated_at=now() where j.user_id in (m0.user_a,m0.user_b) and (app_private.blocked(m0.user_a,m0.user_b) or app_private.compute_match(m0.user_a,m0.user_b) is null);
 n:=0;
 for c in
 with candidates as (
 select other.user_id,count(*) shared from public.music_items mine join public.music_items other on other.kind=mine.kind and other.norm=mine.norm and other.user_id<>mine.user_id
 join public.profiles p on p.user_id=other.user_id and p.discoverable
 where mine.user_id=j.user_id and mine.kind in ('artist','track') and not app_private.blocked(mine.user_id,other.user_id)
 group by other.user_id having count(*)>=3
 ) select * from candidates where app_private.searchable(user_id) and (j.cursor_count is null or shared<j.cursor_count or (shared=j.cursor_count and user_id>j.cursor_user)) order by shared desc,user_id limit 200
 loop
 n:=n+1; last_count:=c.shared; last_user:=c.user_id;
 a:=least(j.user_id,c.user_id); b:=greatest(j.user_id,c.user_id);
 r:=app_private.compute_match(a,b); if r is null then continue; end if; s:=app_private.compute_match(b,a);
 -- Serialize pair creation and alert state across concurrent workers.
 perform pg_advisory_xact_lock(hashtextextended(a::text||b::text,0));
 fresh:=not exists(select 1 from public.matches where user_a=a and user_b=b);
 insert into public.matches(user_a,user_b,score,evidence_a,evidence_b) values(a,b,(r->>'score')::int,r->'evidence',s->'evidence') on conflict(user_a,user_b) do update set score=excluded.score,evidence_a=excluded.evidence_a,evidence_b=excluded.evidence_b,status='active',updated_at=now() returning * into m;
 if m.score>=(app_private.cfg('dashboard_threshold'))::int then
 if fresh then perform app_private.bump('match_created'); end if;
 update public.profiles set first_match_at=coalesce(first_match_at,now()) where user_id in (a,b);
 end if;
 if m.score>=(app_private.cfg('alert_threshold'))::int then
 if m.alerted_a_at is null then perform app_private.notify(a,'new_match',m.id,'match:'||m.id::text); end if;
 if m.alerted_b_at is null then perform app_private.notify(b,'new_match',m.id,'match:'||m.id::text); end if;
 update public.matches set alerted_a_at=coalesce(alerted_a_at,now()),alerted_b_at=coalesce(alerted_b_at,now()) where id=m.id;
 end if;
 end loop;
 if n=200 then update app_private.match_jobs set cursor_count=last_count,cursor_user=last_user,locked_at=null where user_id=j.user_id; else delete from app_private.match_jobs where user_id=j.user_id; end if;
 exception when others then
 -- The subtransaction rolls back partial work; retain the durable job without personal error text.
 update app_private.match_jobs set attempts=attempts+1,locked_at=null where user_id=j.user_id;
 end;
 end loop;
end $$;
-- Internal helpers are never directly executable by API roles.
revoke all on all functions in schema app_private from public,anon,authenticated;

