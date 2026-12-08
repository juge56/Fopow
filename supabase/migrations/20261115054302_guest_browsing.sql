-- true for a real (non-guest) signed-in account
create or replace function public.is_member() returns boolean
language sql stable set search_path = '' as
$$ select coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false $$;
grant execute on function public.is_member() to authenticated;
revoke execute on function public.is_member() from anon, public;

-- Guests (anonymous sessions) can read everything but write nothing.
do $$
declare t text;
begin
  foreach t in array array['posts','post_likes','post_comments','stories','alerts','hub_members','threads','thread_replies',
                           'events','event_rsvps','ski_days','swipes','messages','message_reactions'] loop
    execute format('create policy "members only: insert" on public.%I as restrictive for insert to authenticated with check ((select public.is_member()))', t);
    execute format('create policy "members only: update" on public.%I as restrictive for update to authenticated using ((select public.is_member()))', t);
    execute format('create policy "members only: delete" on public.%I as restrictive for delete to authenticated using ((select public.is_member()))', t);
  end loop;
end $$;
create policy "members only: profile update" on public.profiles as restrictive for update to authenticated using ((select public.is_member()));
create policy "members only: uploads" on storage.objects as restrictive for insert to authenticated with check ((select public.is_member()));

-- swipe() runs with elevated rights, so it checks membership itself.
create or replace function public.swipe(target uuid, liked boolean, is_super boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  mine uuid := public.me();
  other record;
  mid uuid;
  shared text;
begin
  if mine is null then raise exception 'not signed in'; end if;
  if not public.is_member() then raise exception 'create an account to swipe'; end if;
  insert into public.swipes (swiper_id, target_id, liked, super)
  values (mine, target, liked, is_super)
  on conflict (swiper_id, target_id) do update set liked = excluded.liked, super = excluded.super, created_at = now();

  if not liked then return null; end if;
  if not exists (select 1 from public.swipes where swiper_id = target and target_id = mine and swipes.liked) then return null; end if;

  select * into other from public.profiles where id = target;
  select t into shared from unnest(other.terrain) t
    where t = any (select unnest(terrain) from public.profiles where id = mine) limit 1;

  insert into public.matches (a_id, b_id, context, resort_id)
  values (least(mine, target), greatest(mine, target),
          case when shared is not null then 'You both ride ' || lower(shared) else 'You both swiped yes' end,
          other.home_resort_id)
  on conflict (a_id, b_id) do nothing
  returning id into mid;

  if mid is null then
    select id into mid from public.matches where a_id = least(mine, target) and b_id = greatest(mine, target);
  elsif other.is_seed then
    insert into public.messages (match_id, sender_id, body) values (mid, target, 'Stoked we matched! First chair this weekend?');
  end if;
  return mid;
end $$;

-- New guests get a placeholder profile but no likes or starter chats; real accounts keep the warm welcome.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  pid uuid;
  m uuid;
  buddy record;
begin
  insert into public.profiles (auth_id, name, home, sport)
  values (new.id,
          coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Guest rider'),
          nullif(trim(new.raw_user_meta_data->>'home'), ''),
          nullif(trim(new.raw_user_meta_data->>'sport'), ''))
  returning id into pid;

  if coalesce(new.is_anonymous, false) then return new; end if;

  insert into public.swipes (swiper_id, target_id, liked)
  select id, pid, true from public.profiles where is_seed and auto_like;

  for buddy in
    select p.id, p.home_resort_id, s.opener, s.ctx
    from (values ('gina', 'Saw you on the deck. Copper park jam on the 24th, you in?', 'You both ride park at Copper Mountain'),
                 ('riley', 'Hey! Weekday laps at Whistler soon? I lap fast and lunch slow.', 'You both like powder days')) as s(handle, opener, ctx)
    join public.profiles p on p.is_seed and lower(split_part(p.name, ' ', 1)) = s.handle
  loop
    insert into public.matches (a_id, b_id, context, resort_id)
    values (least(pid, buddy.id), greatest(pid, buddy.id), buddy.ctx, buddy.home_resort_id)
    returning id into m;
    insert into public.messages (match_id, sender_id, body) values (m, buddy.id, buddy.opener);
  end loop;
  return new;
end $$;

-- Guest profiles stay off the crew deck and leaderboards.
create or replace function public.mark_guest_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  return new;
end $$;
drop function public.mark_guest_profile();
alter table public.profiles add column if not exists is_guest boolean not null default false;
create or replace function public.flag_guest() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.auth_id is not null then
    select coalesce(u.is_anonymous, false) into new.is_guest from auth.users u where u.id = new.auth_id;
  end if;
  return new;
end $$;
revoke execute on function public.flag_guest() from anon, authenticated, public;
create trigger profiles_flag_guest before insert on public.profiles for each row execute function public.flag_guest();
