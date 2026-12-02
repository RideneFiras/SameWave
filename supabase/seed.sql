-- Configuration only. The migration also seeds these values for non-local installs.
insert into app_private.config(key,value) values
 ('dashboard_threshold','35'),('alert_threshold','60'),('free_limit','5'),('unlimited_launch_mode','false'),('premium_enabled','false'),('request_expiry_days','7'),('music_edits_per_hour','10'),('requests_per_day','20'),('consent_version','"2026-12-draft"')
on conflict(key) do nothing;
