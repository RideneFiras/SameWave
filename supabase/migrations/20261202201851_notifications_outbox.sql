create function app_private.get_notifications() returns jsonb language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); result jsonb; begin
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'matchId',match_id,'createdAt',created_at,'readAt',read_at) order by created_at desc,id),'[]') into result from (select * from public.notifications where user_id=u order by created_at desc,id limit 50) n;
 return result;
end $$;
create function app_private.mark_notifications_read(p_ids uuid[]) returns void language plpgsql security definer set search_path='' as $$ declare u uuid:=app_private.uid(); begin update public.notifications set read_at=coalesce(read_at,now()) where user_id=u and id=any(p_ids); end $$;
create function app_private.unsubscribe_email(p_token uuid) returns void language plpgsql security definer set search_path='' as $$ declare u uuid; begin
 update public.notification_preferences set email_alerts=false where unsubscribe_token=p_token and email_alerts returning user_id into u;
 if u is not null then perform app_private.consent(u,'email_alerts',false); end if;
end $$;
create function app_private.claim_outbox(p_batch int) returns jsonb language plpgsql security definer set search_path='' as $$ declare o record; rows jsonb:='[]'; begin
 -- Recover abandoned leases. A provider idempotency key protects retries after delivery.
 with abandoned as (select id from public.notification_outbox where status='sending' and claimed_at<now()-interval '15 minutes' order by claimed_at limit 20 for update skip locked) update public.notification_outbox q set status=case when attempts>=5 then 'failed' else 'pending' end,next_attempt_at=now()+interval '5 minutes'*power(2,attempts),last_error='lease_expired' from abandoned a where q.id=a.id;
 for o in select q.* from public.notification_outbox q where q.status='pending' and q.next_attempt_at<=now() and q.attempts<5 order by q.next_attempt_at,q.id limit least(greatest(coalesce(p_batch,0),0),20) for update skip locked loop
 if not exists(select 1 from public.notification_preferences n join public.profiles p using(user_id) where n.user_id=o.user_id and n.email_alerts and p.discoverable)
 or exists(select 1 from public.notifications n join public.matches m on m.id=n.match_id where o.dedupe_key=n.dedupe_key||':'||n.user_id::text and (app_private.blocked(m.user_a,m.user_b) or (select count(*) from public.profiles where user_id in (m.user_a,m.user_b) and discoverable)<>2)) then
 update public.notification_outbox set status='skipped' where id=o.id;
 else
 update public.notification_outbox set status='sending',attempts=attempts+1,claimed_at=now() where id=o.id;
 rows:=rows||(select jsonb_build_array(jsonb_build_object('id',o.id,'email',a.email,'dedupeKey',o.dedupe_key,'unsubscribeToken',p.unsubscribe_token,'kind',o.kind)) from auth.users a join public.notification_preferences p on p.user_id=a.id where a.id=o.user_id);
 end if;
 end loop;
 return rows;
end $$;
create function app_private.complete_outbox(p_id uuid,p_ok boolean,p_error text) returns void language plpgsql security definer set search_path='' as $$ begin
 -- Do not retain provider response bodies: they may contain recipient data.
 update public.notification_outbox set status=case when p_ok then 'sent' when attempts>=5 then 'failed' else 'pending' end,
 next_attempt_at=case when p_ok then next_attempt_at else now()+interval '5 minutes'*power(2,attempts) end,
 last_error=case when p_ok and p_error='captured' then 'captured' when p_ok then null else 'delivery_failed' end,claimed_at=null
 where id=p_id and status='sending';
end $$;
revoke all on all functions in schema app_private from public,anon,authenticated;

