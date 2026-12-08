-- Ski runs, lifts and spots per resort, baked from OpenStreetMap (ODbL). Read-only to the app.
create table public.resort_maps (
  resort_id text primary key references public.resorts(id) on delete cascade,
  data jsonb not null,
  source text not null default 'OpenStreetMap contributors (ODbL)',
  fetched_at timestamptz not null default now()
);
alter table public.resort_maps enable row level security;
create policy "read resort maps" on public.resort_maps for select to anon, authenticated using (true);
revoke all on public.resort_maps from anon, authenticated;
grant select on public.resort_maps to anon, authenticated;

-- One-time loader, removed after the data is in.
create schema if not exists private;
create table private.bake_token (t text not null);
insert into private.bake_token values ('<one-time token, removed>');
create function public.load_resort_map(token text, rid text, payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.bake_token where t = token) then raise exception 'forbidden'; end if;
  insert into public.resort_maps (resort_id, data) values (rid, payload)
  on conflict (resort_id) do update set data = excluded.data, fetched_at = now();
end $$;
revoke all on function public.load_resort_map(text, text, jsonb) from public;
grant execute on function public.load_resort_map(text, text, jsonb) to anon;
