-- Every "Continue as guest" creates a throwaway anonymous login. Remove guests
-- that haven't been used for 7 days; their profile (and anything linked to it)
-- goes with them through ON DELETE CASCADE. Real accounts are never touched,
-- including guests who upgraded to a real account (is_anonymous becomes false).
create extension if not exists pg_cron with schema pg_catalog;

create or replace function private.delete_stale_guests() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from auth.users
  where is_anonymous
    and coalesce(last_sign_in_at, created_at) < now() - interval '7 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.delete_stale_guests() from public, anon, authenticated;

-- 09:15 UTC = 2:15 AM Mountain time, when nobody's browsing.
select cron.schedule('delete-stale-guests', '15 9 * * *', $$select private.delete_stale_guests()$$);
