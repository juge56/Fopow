-- The resort maps are loaded; remove the one-time upload function and its token.
drop function if exists public.load_resort_map(text, text, jsonb);
drop table if exists private.bake_token;
