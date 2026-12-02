create function app_private.get_me() returns jsonb language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); result jsonb; begin
 perform app_private.ensure_user(u);
 select jsonb_build_object('profile',(select jsonb_build_object('nickname',p.nickname,'adultAttested',true,'discoverable',p.discoverable,'emailAlerts',n.email_alerts,'createdAt',p.created_at) from public.profiles p join public.notification_preferences n using(user_id) where p.user_id=u),'music',app_private.music(u),'contact',(select jsonb_build_object('platform',platform,'handle',handle) from public.private_contacts where user_id=u),'entitlement',(select jsonb_build_object('limit',free_limit,'consumed',consumed,'reserved',(select count(*) from public.connection_requests where sender=u and status='pending' and expires_at>now()),'unlimited',premium or (app_private.cfg('unlimited_launch_mode'))::boolean) from public.entitlements where user_id=u),'searchable',app_private.searchable(u),'isAdmin',exists(select 1 from app_private.admins where user_id=u)) into result;
 return result;
end $$;
create function app_private.save_profile(p_nickname text,p_adult boolean,p_discoverable boolean,p_email_alerts boolean) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); old public.profiles; alerts boolean; begin
 if p_adult is distinct from true or p_discoverable is null or p_email_alerts is null or p_nickname is null or char_length(app_private.clean_display(p_nickname)) not between 2 and 24 then perform app_private.fail('invalid_input'); end if;
 perform app_private.lock_requests();
 perform pg_advisory_xact_lock(hashtextextended(u::text||'profile',0));
 select * into old from public.profiles where user_id=u;
 select email_alerts into alerts from public.notification_preferences where user_id=u;
 perform app_private.ensure_user(u);
 insert into public.profiles(user_id,nickname,adult_attested_at,discoverable) values(u,app_private.clean_display(p_nickname),now(),p_discoverable) on conflict(user_id) do update set nickname=excluded.nickname,discoverable=excluded.discoverable,updated_at=now();
 update public.notification_preferences set email_alerts=p_email_alerts where user_id=u;
 if old.user_id is null then perform app_private.consent(u,'adult_attestation',true); perform app_private.bump('signup'); end if;
 if old.user_id is null or old.discoverable<>p_discoverable then perform app_private.consent(u,'discovery',p_discoverable); end if;
 if old.user_id is null or alerts is distinct from p_email_alerts then perform app_private.consent(u,'email_alerts',p_email_alerts); end if;
 perform app_private.enqueue(u);
end $$;
create function app_private.save_music(p_artists jsonb,p_tracks jsonb,p_genres jsonb,p_minutes int) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=app_private.uid(); k text; arr jsonb; item jsonb; label text; artist text; key text; rank int; maximum int; first_at timestamptz;
begin
 if jsonb_typeof(p_artists) is distinct from 'array' or jsonb_typeof(p_tracks) is distinct from 'array' or jsonb_typeof(p_genres) is distinct from 'array' or (p_minutes is not null and p_minutes not between 0 and 600000) then perform app_private.fail('invalid_input'); end if;
 if not exists(select 1 from public.profiles where user_id=u) then perform app_private.fail('profile_incomplete'); end if;
 perform app_private.rate(u,'music',(app_private.cfg('music_edits_per_hour'))::int,interval '1 hour');
 -- Reject malformed or oversized input even beyond the truncation boundary.
 for k,arr in select 'artist',p_artists union all select 'track',p_tracks union all select 'genre',p_genres loop
 for item in select value from jsonb_array_elements(arr) loop
 if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->case when k='track' then 'title' else 'name' end) is distinct from 'string' then perform app_private.fail('invalid_input'); end if;
 label:=item->>case when k='track' then 'title' else 'name' end;
 if char_length(label)>120 or (k='track' and (jsonb_typeof(item->'artist') is distinct from 'string' or char_length(item->>'artist')>120)) then perform app_private.fail('invalid_input'); end if;
 end loop; end loop;
 delete from public.music_items where user_id=u;
 for k,arr in select 'artist',p_artists union all select 'track',p_tracks union all select 'genre',p_genres loop
 rank:=0; maximum:=case when k='genre' then 10 else 20 end;
 for item in select value from jsonb_array_elements(arr) loop
 label:=app_private.clean_display(item->>case when k='track' then 'title' else 'name' end);
 artist:=case when k='track' then app_private.clean_display(item->>'artist') else null end;
 if label='' or (k='track' and artist='') then continue; end if;
 key:=case when k='track' then app_private.track_key(label,artist) else app_private.compare_key(label) end;
 if key='' or exists(select 1 from public.music_items where user_id=u and kind=k and norm=key) then continue; end if;
 rank:=rank+1;
 insert into public.music_items(user_id,kind,rank,display,artist_display,norm) values(u,k,rank,label,artist,key);
 exit when rank>=maximum;
 end loop; end loop;
 insert into public.listening_stats(user_id,minutes) values(u,p_minutes) on conflict(user_id) do update set minutes=excluded.minutes;
 if app_private.searchable(u) then
 update public.profiles set first_searchable_at=now() where user_id=u and first_searchable_at is null returning first_searchable_at into first_at;
 if first_at is not null then perform app_private.bump('profile_completed'); perform app_private.bump('waiting'); end if;
 end if;
 perform app_private.enqueue(u);
 begin perform app_private.process_match_jobs(1,u); exception when others then null; end;
end $$;
create function app_private.set_discoverable(p_value boolean) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); v boolean; begin
 if p_value is null then perform app_private.fail('invalid_input'); end if;
 perform app_private.lock_requests();
 select discoverable into v from public.profiles where user_id=u for update;
 if v is null then perform app_private.fail('profile_incomplete'); end if;
 if v<>p_value then update public.profiles set discoverable=p_value,updated_at=now() where user_id=u; perform app_private.consent(u,'discovery',p_value); end if;
 if p_value then perform app_private.enqueue(u); end if;
end $$;
create function app_private.set_email_alerts(p_value boolean) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); v boolean; begin
 if p_value is null then perform app_private.fail('invalid_input'); end if;
 perform app_private.ensure_user(u);
 select email_alerts into v from public.notification_preferences where user_id=u for update;
 if v<>p_value then update public.notification_preferences set email_alerts=p_value where user_id=u; perform app_private.consent(u,'email_alerts',p_value); end if;
end $$;
create function app_private.save_contact(p_platform text,p_handle text) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); begin
 if p_platform is null then delete from public.private_contacts where user_id=u; return; end if;
 if p_platform not in ('instagram','x','tiktok','discord','lastfm','other') or p_handle is null or char_length(btrim(p_handle)) not between 1 and 60 then perform app_private.fail('invalid_input'); end if;
 insert into public.private_contacts(user_id,platform,handle) values(u,p_platform,btrim(p_handle)) on conflict(user_id) do update set platform=excluded.platform,handle=excluded.handle;
end $$;
create function app_private.export_my_data() returns jsonb language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); begin
 return jsonb_build_object('me',app_private.get_me(),'consentEvents',(select coalesce(jsonb_agg(to_jsonb(c)-'user_id'),'[]') from public.consent_events c where user_id=u),'preferences',(select jsonb_build_object('emailAlerts',email_alerts) from public.notification_preferences where user_id=u),'requests',(select coalesce(jsonb_agg((to_jsonb(r)-'sender'-'recipient')||jsonb_build_object('direction',case when sender=u then 'outgoing' else 'incoming' end)),'[]') from public.connection_requests r where u in (sender,recipient)),'grants',(select coalesce(jsonb_agg(to_jsonb(g)-'owner'-'recipient'),'[]') from public.sharing_grants g where owner=u));
end $$;
create function app_private.delete_my_account() returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); r record; begin
 perform app_private.lock_requests();
 update public.sharing_grants set fields='{}',revoked_at=now() where owner=u or recipient=u;
 for r in update public.connection_requests set status='cancelled',resolved_at=now() where status='pending' and u in (sender,recipient) returning * loop
 insert into public.credit_ledger(user_id,request_id,kind) values(r.sender,r.id,'release') on conflict do nothing;
 end loop;
 -- Session rows cascade; uid() also rejects still-valid JWTs for a deleted account.
 delete from auth.users where id=u;
end $$;
create function app_private.track_event(p_event text) returns void language plpgsql security definer set search_path='' as $$ begin if p_event is null or p_event not in ('visit','share') then perform app_private.fail('invalid_input'); end if; perform app_private.bump(p_event); end $$;
create function app_private.admin_funnel() returns jsonb language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); begin
 if not exists(select 1 from app_private.admins where user_id=u) then perform app_private.fail('not_allowed'); end if;
 return jsonb_build_object('generatedAt',now(),'totals',(select jsonb_object_agg(e,case when e='quota_reached' then (select count(*) from public.entitlements en where not en.premium and en.consumed+(select count(*) from public.connection_requests cr where cr.sender=en.user_id and cr.status='pending' and cr.expires_at>now())>=en.free_limit) else coalesce((select sum(count) from public.funnel_daily where event=e),0) end) from unnest(array['visit','signup','profile_completed','waiting','match_created','request_sent','request_accepted','share','quota_reached']) e),'matchCoverage',jsonb_build_object('searchableProfiles',(select count(*) from public.profiles where app_private.searchable(user_id)),'withMatch',(select count(*) from public.profiles where app_private.searchable(user_id) and first_match_at is not null)),'medianHoursToFirstMatch',(select percentile_cont(0.5) within group(order by extract(epoch from (first_match_at-first_searchable_at))/3600) from public.profiles where first_match_at is not null and first_searchable_at is not null),'daily',(select coalesce(jsonb_agg(jsonb_build_object('day',day,'event',event,'count',count) order by day,event),'[]') from public.funnel_daily));
end $$;
-- Build only the frozen RPC surface. Internal helpers never receive API grants.
do $$ declare f record; args text; calls text; api_role text; begin
 for f in select p.*,pg_get_function_arguments(p.oid) args,pg_get_function_identity_arguments(p.oid) identity_args,pg_get_function_result(p.oid) result from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='app_private' loop
 execute format('alter function app_private.%I(%s) security definer',f.proname,f.identity_args);
 execute format('revoke all on function app_private.%I(%s) from public,anon,authenticated,service_role',f.proname,f.identity_args);
 if f.proname=any(array['get_me','save_profile','save_music','set_discoverable','set_email_alerts','save_contact','get_matches','send_request','respond_request','cancel_request','get_connections','update_sharing','block_match','report_match','get_notifications','mark_notifications_read','export_my_data','delete_my_account','track_event','admin_funnel','unsubscribe_email','claim_outbox','complete_outbox']) then
 select coalesce(string_agg('$'||i,',' order by i),'') into calls from generate_series(1,f.pronargs) i;
 execute format('create function public.%I(%s) returns %s language sql security invoker set search_path='''' as %L',f.proname,f.args,f.result,format('select app_private.%I(%s)',f.proname,calls));
 execute format('revoke all on function public.%I(%s) from public,anon,authenticated,service_role',f.proname,f.identity_args);
 api_role:=case when f.proname in ('claim_outbox','complete_outbox') then 'service_role' else 'authenticated' end;
 execute format('grant execute on function app_private.%I(%s) to %I',f.proname,f.identity_args,api_role);
 execute format('grant execute on function public.%I(%s) to %I',f.proname,f.identity_args,api_role);
 if f.proname in ('track_event','unsubscribe_email') then
 execute format('grant execute on function app_private.%I(%s) to anon',f.proname,f.identity_args);
 execute format('grant execute on function public.%I(%s) to anon',f.proname,f.identity_args);
 end if;
 end if;
 end loop;
end $$;
do $$ begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
 perform cron.schedule('samewave-match-jobs','*/5 * * * *','select app_private.process_match_jobs()');
 perform cron.schedule('samewave-request-expiry','0 * * * *','select app_private.expire_requests()');
 end if;
end $$;

