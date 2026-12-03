-- One shared artist out of five scores about 8 to 10. Since a shared artist or song is now required,
-- show such pairs from 5 as "a small overlap".
update app_private.config set value = '5'::jsonb where key = 'suggest_threshold';
