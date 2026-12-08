-- Conversations can now start from a story reply, not only from a mutual swipe.
alter table public.matches add column source text not null default 'swipe' check (source in ('swipe', 'story'));
alter table public.messages drop constraint messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('text', 'meetup', 'story'));

/**
 * Returns the conversation between you and `target`, creating it when you reply
 * to one of their stories. Without a story, you can only open chats with riders
 * you're already connected to (your crew), so it can't be used to cold-message anyone.
 */
create function public.open_chat(target uuid, story uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  mine uuid := public.me();
  lo uuid; hi uuid; mid uuid;
begin
  if mine is null then raise exception 'not signed in'; end if;
  if not public.is_member() then raise exception 'create an account to message riders'; end if;
  if target = mine then raise exception 'that''s you'; end if;
  lo := least(mine, target); hi := greatest(mine, target);
  select id into mid from public.matches where a_id = lo and b_id = hi;
  if mid is not null then return mid; end if;
  if story is null then raise exception 'you can only message your crew'; end if;
  if not exists (select 1 from public.stories s where s.id = story and s.author_id = target) then raise exception 'story not found'; end if;
  if exists (select 1 from public.profiles p where p.id = target and p.is_guest) then raise exception 'rider not found'; end if;
  insert into public.matches (a_id, b_id, source, context) values (lo, hi, 'story', 'Story reply') returning id into mid;
  return mid;
end $$;
revoke all on function public.open_chat(uuid, uuid) from public, anon;
grant execute on function public.open_chat(uuid, uuid) to authenticated;
