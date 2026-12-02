create schema app_private;
revoke all on schema app_private from public,anon,authenticated;
grant usage on schema app_private to authenticated,anon,service_role;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema app_private revoke execute on functions from public;
alter default privileges in schema public revoke all on tables from anon,authenticated;
alter default privileges in schema app_private revoke all on tables from anon,authenticated;
create table public.profiles(user_id uuid primary key references auth.users on delete cascade,nickname text not null check(char_length(nickname) between 2 and 24),adult_attested_at timestamptz not null,discoverable boolean not null default false,updated_at timestamptz not null default now(),first_searchable_at timestamptz,first_match_at timestamptz,created_at timestamptz not null default now());
create table public.music_items(user_id uuid not null references auth.users on delete cascade,kind text not null check(kind in ('artist','track','genre')),rank int not null check(rank between 1 and 20 and (kind<>'genre' or rank<=10)),display text not null check(char_length(display) between 1 and 120),artist_display text check(char_length(artist_display) between 1 and 120),norm text not null check(norm<>''),created_at timestamptz not null default now(),primary key(user_id,kind,rank),unique(user_id,kind,norm),check((kind='track')=(artist_display is not null)));
create index music_candidate on public.music_items(kind,norm,user_id);
create table public.listening_stats(user_id uuid primary key references auth.users on delete cascade,minutes int check(minutes between 0 and 600000),created_at timestamptz not null default now());
create table public.consent_events(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,purpose text not null check(purpose in ('adult_attestation','discovery','email_alerts','share_fields')),granted boolean not null,version text not null,detail jsonb not null default '{}',created_at timestamptz not null default now());
create table public.notification_preferences(user_id uuid primary key references auth.users on delete cascade,email_alerts boolean not null default false,unsubscribe_token uuid not null unique default gen_random_uuid(),created_at timestamptz not null default now());
create table public.private_contacts(user_id uuid primary key references auth.users on delete cascade,platform text not null check(platform in ('instagram','x','tiktok','discord','lastfm','other')),handle text not null check(char_length(handle) between 1 and 60),created_at timestamptz not null default now());
create table public.matches(id uuid primary key default gen_random_uuid(),user_a uuid not null references auth.users on delete cascade,user_b uuid not null references auth.users on delete cascade,check(user_a<user_b),unique(user_a,user_b),score int not null check(score between 0 and 100),algorithm_version text not null default 'v1',evidence_a jsonb not null,evidence_b jsonb not null,status text not null default 'active' check(status in ('active','stale')),alerted_a_at timestamptz,alerted_b_at timestamptz,updated_at timestamptz not null default now(),created_at timestamptz not null default now());
create table public.connection_requests(id uuid primary key default gen_random_uuid(),match_id uuid not null references public.matches on delete cascade,sender uuid not null references auth.users on delete cascade,recipient uuid not null references auth.users on delete cascade,check(sender<>recipient),status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled','expired')),offered_fields text[] not null check(cardinality(offered_fields)>0 and offered_fields <@ array['nickname','social','top_lists']::text[] and 'nickname'=any(offered_fields)),expires_at timestamptz not null,resolved_at timestamptz,created_at timestamptz not null default now());
create unique index one_live_request on public.connection_requests(match_id) where status in ('pending','accepted');
create index request_expiry on public.connection_requests(expires_at) where status='pending';
create table public.sharing_grants(match_id uuid not null references public.matches on delete cascade,owner uuid not null references auth.users on delete cascade,recipient uuid not null references auth.users on delete cascade,fields text[] not null check(fields <@ array['nickname','social','top_lists']::text[]),revoked_at timestamptz,created_at timestamptz not null default now(),primary key(match_id,owner),check(owner<>recipient));
create table public.blocks(blocker uuid not null references auth.users on delete cascade,blocked uuid not null references auth.users on delete cascade,created_at timestamptz not null default now(),primary key(blocker,blocked),check(blocker<>blocked));
create table public.reports(id uuid primary key default gen_random_uuid(),reporter uuid not null references auth.users on delete cascade,reported uuid references auth.users on delete set null,match_id uuid references public.matches on delete set null,reason text not null check(reason in ('harassment','spam','impersonation','underage','other')),details text not null check(char_length(details)<=1000),status text not null default 'open' check(status in ('open','closed')),created_at timestamptz not null default now());
create table public.entitlements(user_id uuid primary key references auth.users on delete cascade,free_limit int not null default 5 check(free_limit>=0),consumed int not null default 0 check(consumed>=0),premium boolean not null default false,created_at timestamptz not null default now());
create table public.credit_ledger(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,request_id uuid not null references public.connection_requests on delete cascade,kind text not null check(kind in ('reserve','release','consume')),created_at timestamptz not null default now(),unique(request_id,kind));
create table public.notifications(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,kind text not null check(kind in ('new_match','request_received','request_accepted','request_declined','request_expired')),match_id uuid references public.matches on delete cascade,read_at timestamptz,dedupe_key text not null,created_at timestamptz not null default now(),unique(user_id,dedupe_key));
create table public.notification_outbox(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,channel text not null default 'email' check(channel='email'),kind text not null,dedupe_key text not null unique,payload jsonb not null default '{}' check(payload='{}'::jsonb),status text not null default 'pending' check(status in ('pending','sending','sent','failed','skipped')),attempts int not null default 0 check(attempts between 0 and 5),next_attempt_at timestamptz not null default now(),last_error text,claimed_at timestamptz,created_at timestamptz not null default now());
create index outbox_due on public.notification_outbox(status,next_attempt_at);
create table public.funnel_daily(day date not null default current_date,event text not null check(event in ('visit','signup','profile_completed','waiting','match_created','request_sent','request_accepted','share','quota_reached')),count bigint not null default 0 check(count>=0),created_at timestamptz not null default now(),primary key(day,event));
create table app_private.config(key text primary key,value jsonb not null,created_at timestamptz not null default now());
create table app_private.admins(user_id uuid primary key references auth.users on delete cascade,created_at timestamptz not null default now());
create table app_private.match_jobs(user_id uuid primary key references auth.users on delete cascade,enqueued_at timestamptz not null default now(),attempts int not null default 0,locked_at timestamptz,cursor_count bigint,cursor_user uuid,created_at timestamptz not null default now());
create table app_private.rate_events(user_id uuid not null references auth.users on delete cascade,action text not null,at timestamptz not null default now(),created_at timestamptz not null default now());
create index rate_owner on app_private.rate_events(user_id,action,at);
do $$ declare t record; begin
 for t in select schemaname,tablename from pg_tables where schemaname in ('public','app_private') loop
 execute format('alter table %I.%I enable row level security',t.schemaname,t.tablename);
 execute format('revoke all on %I.%I from public,anon,authenticated',t.schemaname,t.tablename);
 end loop;
end $$;
do $$ declare t text; begin
 foreach t in array array['profiles','music_items','listening_stats','private_contacts','entitlements','notification_preferences'] loop
 execute format('create policy own_select on public.%I for select to authenticated using ((select auth.uid())=user_id)',t);
 if t<>'notification_preferences' then execute format('grant select on public.%I to authenticated',t); end if;
 end loop;
end $$;
grant select(user_id,email_alerts,created_at) on public.notification_preferences to authenticated;
-- FK indexes also support deletion without full-table locks/scans.
do $$ declare r record; begin
 for r in select n.nspname,c.relname,a.attname from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum=k.conkey[1] where k.contype='f' and n.nspname in ('public','app_private') loop
 execute format('create index if not exists %I on %I.%I(%I)',r.relname||'_'||r.attname||'_fk',r.nspname,r.relname,r.attname);
 end loop;
end $$;
insert into app_private.config(key,value) values ('dashboard_threshold','35'),('alert_threshold','60'),('free_limit','5'),('unlimited_launch_mode','false'),('premium_enabled','false'),('request_expiry_days','7'),('music_edits_per_hour','10'),('requests_per_day','20'),('consent_version','"2026-12-draft"');
