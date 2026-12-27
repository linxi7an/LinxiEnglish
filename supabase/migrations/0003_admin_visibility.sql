-- Expose only the current user's admin status to the app. The admin table itself
-- remains unreadable from the browser.
create or replace function public.current_user_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
revoke all on function public.current_user_is_admin() from public, anon;
grant execute on function public.current_user_is_admin() to authenticated;
