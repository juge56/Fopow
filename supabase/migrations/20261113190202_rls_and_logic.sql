-- ============ row level security ============
alter table public.resorts enable row level security;
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.stories enable row level security;
alter table public.alerts enable row level security;
alter table public.hub_members enable row level security;
alter table public.channels enable row level security;
alter table public.threads enable row level security;
alter table public.thread_replies enable row level security;
alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.swipes enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.ski_days enable row level security;

-- public content: readable by any signed-in user
create policy "read resorts" on public.resorts for select to authenticated using (true);
create policy "read channels" on public.channels for select to authenticated using (true);
create policy "read profiles" on public.profiles for select to authenticated using (true);
create policy "read posts" on public.posts for select to authenticated using (true);
create policy "read likes" on public.post_likes for select to authenticated using (true);
create policy "read comments" on public.post_comments for select to authenticated using (true);
create policy "read stories" on public.stories for select to authenticated using (true);
create policy "read alerts" on public.alerts for select to authenticated using (true);
create policy "read hub members" on public.hub_members for select to authenticated using (true);
create policy "read threads" on public.threads for select to authenticated using (true);
create policy "read replies" on public.thread_replies for select to authenticated using (true);
create policy "read events" on public.events for select to authenticated using (true);
create policy "read rsvps" on public.event_rsvps for select to authenticated using (true);
create policy "read days" on public.ski_days for select to authenticated using (true);

-- own rows only for writes
create policy "update own profile" on public.profiles for update to authenticated
  using (auth_id = (select auth.uid())) with check (auth_id = (select auth.uid()));

create policy "write own posts" on public.posts for insert to authenticated with check (author_id = (select public.me()));
create policy "delete own posts" on public.posts for delete to authenticated using (author_id = (select public.me()));
create policy "like" on public.post_likes for insert to authenticated with check (profile_id = (select public.me()));
create policy "unlike" on public.post_likes for delete to authenticated using (profile_id = (select public.me()));
create policy "comment" on public.post_comments for insert to authenticated with check (author_id = (select public.me()));
create policy "delete own comment" on public.post_comments for delete to authenticated using (author_id = (select public.me()));
create policy "post story" on public.stories for insert to authenticated with check (author_id = (select public.me()));
create policy "post alert" on public.alerts for insert to authenticated with check (author_id = (select public.me()));
create policy "join hub" on public.hub_members for insert to authenticated with check (profile_id = (select public.me()));
create policy "leave hub" on public.hub_members for delete to authenticated using (profile_id = (select public.me()));
create policy "start thread" on public.threads for insert to authenticated with check (author_id = (select public.me()));
create policy "delete own thread" on public.threads for delete to authenticated using (author_id = (select public.me()));
create policy "reply" on public.thread_replies for insert to authenticated with check (author_id = (select public.me()));
create policy "host event" on public.events for insert to authenticated with check (host_id = (select public.me()));
create policy "rsvp" on public.event_rsvps for insert to authenticated with check (profile_id = (select public.me()));
create policy "change rsvp" on public.event_rsvps for update to authenticated
  using (profile_id = (select public.me())) with check (profile_id = (select public.me()));
create policy "cancel rsvp" on public.event_rsvps for delete to authenticated using (profile_id = (select public.me()));
create policy "log day" on public.ski_days for insert to authenticated with check (profile_id = (select public.me()));

-- crew: you only see your own swipes; matches and messages only if you are in them
create policy "own swipes" on public.swipes for select to authenticated using (swiper_id = (select public.me()));
create policy "swipe" on public.swipes for insert to authenticated with check (swiper_id = (select public.me()));
create policy "my matches" on public.matches for select to authenticated using ((select public.me()) in (a_id, b_id));
create policy "read chat" on public.messages for select to authenticated using ((select public.is_match_member(match_id)));
create policy "send chat" on public.messages for insert to authenticated
  with check (sender_id = (select public.me()) and (select public.is_match_member(match_id)));
create policy "read reactions" on public.message_reactions for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and (select public.is_match_member(m.match_id))));
create policy "react" on public.message_reactions for insert to authenticated
  with check (profile_id = (select public.me()) and exists (select 1 from public.messages m where m.id = message_id and (select public.is_match_member(m.match_id))));
create policy "change reaction" on public.message_reactions for update to authenticated
  using (profile_id = (select public.me())) with check (profile_id = (select public.me()));
create policy "unreact" on public.message_reactions for delete to authenticated using (profile_id = (select public.me()));

-- a profile cannot change its own score or seed flags
revoke update on public.profiles from authenticated;
grant update (name, avatar, cover, photo, home, bio, sport, age, home_resort_id, level, terrain, status, last_active) on public.profiles to authenticated;

-- ============ new account -> profile, plus a warm welcome ============
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  pid uuid;
  m uuid;
  buddy record;
begin
  insert into public.profiles (auth_id, name, home, sport)
  values (new.id,
          coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)),
          nullif(trim(new.raw_user_meta_data->>'home'), ''),
          nullif(trim(new.raw_user_meta_data->>'sport'), ''))
  returning id into pid;

  -- seed riders flagged auto_like have already said yes, so a right swipe on them matches
  insert into public.swipes (swiper_id, target_id, liked)
  select id, pid, true from public.profiles where is_seed and auto_like;

  -- two starter matches with conversations so the inbox is never empty
  for buddy in
    select p.id, p.name, p.home_resort_id, s.opener, s.ctx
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

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ============ swiping: returns the match id when it is mutual ============
create or replace function public.swipe(target uuid, liked boolean, is_super boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  mine uuid := public.me();
  other record;
  mid uuid;
  shared text;
begin
  if mine is null then raise exception 'not signed in'; end if;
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
          case when shared is not null then 'You both ride ' || lower(shared)
               else 'You both swiped yes' end,
          other.home_resort_id)
  on conflict (a_id, b_id) do nothing
  returning id into mid;

  if mid is null then
    select id into mid from public.matches where a_id = least(mine, target) and b_id = greatest(mine, target);
  elsif other.is_seed then
    insert into public.messages (match_id, sender_id, body)
    values (mid, target, 'Stoked we matched! First chair this weekend?');
  end if;
  return mid;
end $$;

-- mark everything the other person sent in a chat as read
create or replace function public.mark_read(m uuid) returns void
language sql security definer set search_path = '' as $$
  update public.messages set read_at = now()
  where match_id = m and read_at is null and sender_id <> public.me() and public.is_match_member(m)
$$;

-- logging a day updates the rider's season totals and score
create or replace function public.apply_ski_day() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set
    season_days = season_days + 1,
    season_vert_ft = season_vert_ft + round(new.down_m * 3.28084)::int,
    season_dist_mi = season_dist_mi + new.dist_mi,
    season_runs = season_runs + new.runs,
    season_top_mph = greatest(season_top_mph, round(new.max_mph)::int),
    score = score + round(new.down_m * 3.28084 / 100)::int,
    last_active = now()
  where id = new.profile_id;
  return new;
end $$;
create trigger on_ski_day after insert on public.ski_days for each row execute function public.apply_ski_day();

revoke execute on function public.swipe(uuid, boolean, boolean) from anon, public;
revoke execute on function public.mark_read(uuid) from anon, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.apply_ski_day() from anon, authenticated, public;
grant execute on function public.swipe(uuid, boolean, boolean) to authenticated;
grant execute on function public.mark_read(uuid) to authenticated;

-- ============ media storage + realtime ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 15728640, array['image/jpeg','image/png','image/webp','image/heic','video/mp4','video/quicktime']);

create policy "upload own media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

alter publication supabase_realtime add table public.messages, public.message_reactions, public.threads, public.thread_replies, public.matches;
