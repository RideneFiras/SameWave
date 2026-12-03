-- Thresholds tuned by the local simulation (scripts/simulate.mjs, 400 listeners with five-item lists):
-- at 35 only 38% of listeners saw any match and almost nobody reached the 60 alert; at 25, 86% do.
update app_private.config set value = '25'::jsonb where key = 'dashboard_threshold';
update app_private.config set value = '40'::jsonb where key = 'alert_threshold';
