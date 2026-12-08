revoke execute on function public.me() from anon, public;
revoke execute on function public.is_match_member(uuid) from anon, public;
grant execute on function public.me() to authenticated;
grant execute on function public.is_match_member(uuid) to authenticated;
