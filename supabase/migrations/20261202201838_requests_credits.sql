create function app_private.lock_requests() returns void language sql set search_path='' as $$ select pg_advisory_xact_lock(73001) $$;
create function app_private.fields(u uuid,f text[],allow_empty boolean default false) returns void language plpgsql security definer set search_path='' as $$ begin
 if f is null or array_position(f,null) is not null or not (f <@ array['nickname','social','top_lists']::text[]) or (not allow_empty and (cardinality(f)=0 or not ('nickname'=any(f)))) or (cardinality(f)>0 and not ('nickname'=any(f))) then perform app_private.fail('invalid_input'); end if;
 if 'social'=any(f) and not exists(select 1 from public.private_contacts where user_id=u) then perform app_private.fail('invalid_input'); end if;
end $$;
create function app_private.consent(u uuid,p text,g boolean,d jsonb default '{}') returns void language sql security definer set search_path='' as $$ insert into public.consent_events(user_id,purpose,granted,version,detail) values(u,p,g,app_private.cfg('consent_version')#>>'{}',d) $$;
create function app_private.ensure_user(u uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 insert into public.entitlements(user_id,free_limit) values(u,(app_private.cfg('free_limit'))::int) on conflict do nothing;
 insert into public.notification_preferences(user_id) values(u) on conflict do nothing;
end $$;
create function app_private.rate(u uuid,a text,lim int,period interval) returns void language plpgsql security definer set search_path='' as $$ begin
 perform pg_advisory_xact_lock(hashtextextended(u::text||a,0));
 if (select count(*) from app_private.rate_events where user_id=u and action=a and at>now()-period)>=lim then perform app_private.fail('rate_limited'); end if;
 insert into app_private.rate_events(user_id,action) values(u,a);
end $$;
create function app_private.expire_requests() returns void language plpgsql security definer set search_path='' as $$ declare r record; begin
 perform app_private.lock_requests();
 for r in update public.connection_requests set status='expired',resolved_at=now() where status='pending' and expires_at<=now() returning * loop
 insert into public.credit_ledger(user_id,request_id,kind) values(r.sender,r.id,'release') on conflict do nothing;
 perform app_private.notify(r.sender,'request_expired',r.match_id,'expired:'||r.id::text);
 end loop;
end $$;
create function app_private.pair(p_match_id uuid,u uuid,require_visible boolean default true) returns public.matches language plpgsql security definer set search_path='' as $$ declare m public.matches; other uuid; begin
 select * into m from public.matches where id=p_match_id and u in (user_a,user_b);
 if m.id is null then perform app_private.fail('not_available'); end if;
 other:=case when m.user_a=u then m.user_b else m.user_a end;
 if app_private.blocked(u,other) then perform app_private.fail('not_available'); end if;
 if require_visible and not exists(select 1 from public.profiles where user_id=other and discoverable) and not exists(select 1 from public.connection_requests where match_id=m.id and status='accepted') then perform app_private.fail('not_available'); end if;
 return m;
end $$;
create function app_private.send_request(p_match_id uuid,p_fields text[]) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=app_private.uid(); m public.matches; e public.entitlements; other uuid; rid uuid; reserved int;
begin
 perform app_private.lock_requests(); perform app_private.expire_requests();
 m:=app_private.pair(p_match_id,u);
 perform 1 from public.matches where id=m.id for update;
 other:=case when m.user_a=u then m.user_b else m.user_a end;
 if not app_private.searchable(u) then perform app_private.fail('profile_incomplete'); end if;
 if not app_private.searchable(other) or (select count(*) from public.profiles where user_id in (u,other) and discoverable)<>2 or m.status<>'active' then perform app_private.fail('not_available'); end if;
 if exists(select 1 from public.connection_requests where match_id=m.id and status in ('pending','accepted')) then perform app_private.fail('not_available'); end if;
 perform app_private.fields(u,p_fields); perform app_private.ensure_user(u);
 select * into e from public.entitlements where user_id=u for update;
 perform app_private.rate(u,'request',(app_private.cfg('requests_per_day'))::int,interval '1 day');
 select count(*) into reserved from public.connection_requests where sender=u and status='pending' and expires_at>now();
 if not (e.premium or (app_private.cfg('unlimited_launch_mode'))::boolean) and e.consumed+reserved>=e.free_limit then
 -- The exception rolls this transaction back, so quota_reached is reported from account state in admin_funnel instead of a counter.
 perform app_private.fail('quota_exhausted');
 end if;
 insert into public.connection_requests(match_id,sender,recipient,offered_fields,expires_at) values(m.id,u,other,p_fields,now()+make_interval(days=>(app_private.cfg('request_expiry_days'))::int)) returning id into rid;
 insert into public.credit_ledger(user_id,request_id,kind) values(u,rid,'reserve');
 perform app_private.consent(u,'share_fields',true,jsonb_build_object('matchId',m.id,'fields',p_fields,'stage','offer'));
 perform app_private.notify(other,'request_received',m.id,'request:'||rid::text); perform app_private.bump('request_sent');
end $$;
create function app_private.respond_request(p_request_id uuid,p_action text,p_fields text[]) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=app_private.uid(); r public.connection_requests; e public.entitlements; reserved int; m public.matches;
begin
 perform app_private.lock_requests(); perform app_private.expire_requests();
 select * into r from public.connection_requests where id=p_request_id and recipient=u and status='pending' and expires_at>now() for update;
 if r.id is null then perform app_private.fail('not_available'); end if;
 m:=app_private.pair(r.match_id,u);
 if p_action is null or p_action not in ('accept','decline') then perform app_private.fail('invalid_input'); end if;
 if p_action='accept' then
 if not app_private.searchable(u) or not app_private.searchable(r.sender) or (select count(*) from public.profiles where user_id in (u,r.sender) and discoverable)<>2 then perform app_private.fail('not_available'); end if;
 perform app_private.fields(u,p_fields);
 begin perform app_private.fields(r.sender,r.offered_fields); exception when sqlstate 'P0001' then perform app_private.fail('not_available'); end;
 select * into e from public.entitlements where user_id=r.sender for update;
 select count(*) into reserved from public.connection_requests where sender=r.sender and status='pending' and expires_at>now() and id<>r.id;
 if not (e.premium or (app_private.cfg('unlimited_launch_mode'))::boolean) and e.consumed+reserved>=e.free_limit then perform app_private.fail('quota_exhausted'); end if;
 update public.entitlements set consumed=consumed+1 where user_id=r.sender;
 insert into public.credit_ledger(user_id,request_id,kind) values(r.sender,r.id,'consume');
 update public.connection_requests set status='accepted',resolved_at=now() where id=r.id;
 insert into public.sharing_grants(match_id,owner,recipient,fields) values(r.match_id,r.sender,u,r.offered_fields),(r.match_id,u,r.sender,p_fields);
 perform app_private.consent(r.sender,'share_fields',true,jsonb_build_object('matchId',r.match_id,'fields',r.offered_fields));
 perform app_private.consent(u,'share_fields',true,jsonb_build_object('matchId',r.match_id,'fields',p_fields));
 perform app_private.notify(r.sender,'request_accepted',r.match_id,'accepted:'||r.id::text); perform app_private.bump('request_accepted');
 else
 update public.connection_requests set status='declined',resolved_at=now() where id=r.id;
 insert into public.credit_ledger(user_id,request_id,kind) values(r.sender,r.id,'release') on conflict do nothing;
 perform app_private.notify(r.sender,'request_declined',r.match_id,'declined:'||r.id::text);
 end if;
end $$;
create function app_private.cancel_request(p_request_id uuid) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); r public.connection_requests; begin
 perform app_private.lock_requests(); perform app_private.expire_requests();
 select * into r from public.connection_requests where id=p_request_id and sender=u and status='pending' for update;
 if r.id is null then perform app_private.fail('not_available'); end if;
 update public.connection_requests set status='cancelled',resolved_at=now() where id=r.id;
 insert into public.credit_ledger(user_id,request_id,kind) values(u,r.id,'release') on conflict do nothing;
end $$;
create function app_private.get_matches() returns jsonb language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); result jsonb; begin
 perform app_private.expire_requests();
 select coalesce(jsonb_agg(v order by score desc,created_at,id),'[]') into result from (
 select m.score,m.created_at,m.id,jsonb_build_object('matchId',m.id,'score',m.score,'algorithmVersion',m.algorithm_version,'evidence',case when m.user_a=u then m.evidence_a else m.evidence_b end,'createdAt',m.created_at,'connected',coalesce(r.status='accepted',false),'request',case when r.id is null then null else jsonb_build_object('id',r.id,'direction',case when r.sender=u then 'outgoing' else 'incoming' end,'status',r.status,'createdAt',r.created_at,'expiresAt',r.expires_at,'offeredFields',r.offered_fields) end) v
 from public.matches m join public.profiles p on p.user_id=case when m.user_a=u then m.user_b else m.user_a end
 left join lateral(select * from public.connection_requests cr where cr.match_id=m.id order by (status='accepted') desc,created_at desc,id limit 1) r on true
 where u in (m.user_a,m.user_b) and not app_private.blocked(m.user_a,m.user_b) and (p.discoverable or r.status='accepted') and ((m.status='active' and m.score>=(app_private.cfg('dashboard_threshold'))::int) or r.id is not null)
 ) q; return result;
end $$;
create function app_private.music(u uuid,include_minutes boolean default true) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('artists',coalesce((select jsonb_agg(jsonb_build_object('name',display) order by rank) from public.music_items where user_id=u and kind='artist'),'[]'),'tracks',coalesce((select jsonb_agg(jsonb_build_object('title',display,'artist',artist_display) order by rank) from public.music_items where user_id=u and kind='track'),'[]'),'genres',coalesce((select jsonb_agg(jsonb_build_object('name',display) order by rank) from public.music_items where user_id=u and kind='genre'),'[]'),'minutes',case when include_minutes then (select minutes from public.listening_stats where user_id=u) else null end)
$$;

create function app_private.get_connections() returns jsonb language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); result jsonb; begin
 select coalesce(jsonb_agg(jsonb_build_object('matchId',m.id,'score',m.score,'connectedAt',r.resolved_at,'mine',coalesce(to_jsonb(mine.fields),'[]'::jsonb),'theirs',
 (case when 'nickname'=any(theirs.fields) then jsonb_build_object('nickname',p.nickname) else '{}'::jsonb end)||
 (case when 'social'=any(theirs.fields) and c.user_id is not null then jsonb_build_object('social',jsonb_build_object('platform',c.platform,'handle',c.handle)) else '{}'::jsonb end)||
 (case when 'top_lists'=any(theirs.fields) then jsonb_build_object('topLists',app_private.music(p.user_id,false)) else '{}'::jsonb end)) order by r.resolved_at,m.id),'[]') into result
 from public.matches m join public.connection_requests r on r.match_id=m.id and r.status='accepted'
 join public.profiles p on p.user_id=case when m.user_a=u then m.user_b else m.user_a end
 left join public.private_contacts c on c.user_id=p.user_id
 left join public.sharing_grants mine on mine.match_id=m.id and mine.owner=u and mine.revoked_at is null
 left join public.sharing_grants theirs on theirs.match_id=m.id and theirs.owner=p.user_id and theirs.recipient=u and theirs.revoked_at is null
 where u in (m.user_a,m.user_b) and not app_private.blocked(m.user_a,m.user_b);
 return result;
end $$;
create function app_private.update_sharing(p_match_id uuid,p_fields text[]) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); m public.matches; begin
 perform app_private.lock_requests(); m:=app_private.pair(p_match_id,u);
 if not exists(select 1 from public.connection_requests where match_id=m.id and status='accepted') then perform app_private.fail('not_available'); end if;
 perform app_private.fields(u,p_fields,true);
 update public.sharing_grants set fields=p_fields,revoked_at=case when cardinality(p_fields)=0 then now() else null end where match_id=m.id and owner=u;
 perform app_private.consent(u,'share_fields',cardinality(p_fields)>0,jsonb_build_object('matchId',m.id,'fields',p_fields));
end $$;
create function app_private.block_match(p_match_id uuid) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); m public.matches; r record; begin
 perform app_private.lock_requests();
 -- Block remains possible while a counterpart has paused discovery.
 m:=app_private.pair(p_match_id,u,false);
 insert into public.blocks(blocker,blocked) values(u,case when m.user_a=u then m.user_b else m.user_a end) on conflict do nothing;
 update public.sharing_grants set fields='{}',revoked_at=now() where match_id=m.id;
 for r in update public.connection_requests set status='cancelled',resolved_at=now() where match_id=m.id and status='pending' returning * loop
 insert into public.credit_ledger(user_id,request_id,kind) values(r.sender,r.id,'release') on conflict do nothing;
 end loop;
 update public.matches set status='stale',updated_at=now() where id=m.id;
 -- Prevent already-queued email for this pair from being delivered after blocking.
 update public.notification_outbox o set status='skipped' where status in ('pending','sending') and exists(select 1 from public.notifications n where n.match_id=m.id and o.dedupe_key=n.dedupe_key||':'||n.user_id::text);
end $$;
create function app_private.report_match(p_match_id uuid,p_reason text,p_details text) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); m public.matches; begin
 select * into m from public.matches where id=p_match_id and u in (user_a,user_b);
 if m.id is null then perform app_private.fail('not_available'); end if;
 if p_reason is null or p_reason not in ('harassment','spam','impersonation','underage','other') or p_details is null or char_length(p_details)>1000 then perform app_private.fail('invalid_input'); end if;
 perform app_private.rate(u,'report',5,interval '1 day');
 insert into public.reports(reporter,reported,match_id,reason,details) values(u,case when m.user_a=u then m.user_b else m.user_a end,m.id,p_reason,p_details);
end $$;
revoke all on all functions in schema app_private from public,anon,authenticated;

