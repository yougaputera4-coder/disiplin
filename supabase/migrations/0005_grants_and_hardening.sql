-- 1) Make sure signed-in users can use the tables (RLS still decides which rows).
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.habits to authenticated;
grant update on public.profiles to authenticated;

-- 2) Internal helper functions must not be callable from the browser.
revoke execute on function public.day_met(uuid, date) from public, anon, authenticated;
revoke execute on function public.streak_ending(uuid, date) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 3) Ensure the app functions are callable by signed-in users.
grant execute on function public.toggle_habit_completion(uuid, date) to authenticated;
grant execute on function public.get_leaderboard(int) to authenticated;
grant execute on function public.get_my_position() to authenticated;
grant execute on function public.get_daily_activity(date, date) to authenticated;
