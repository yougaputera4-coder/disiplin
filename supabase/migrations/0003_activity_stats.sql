-- Per-day activity for charts, heatmap and reports (one row per day, zeros included).
create function public.get_daily_activity(p_from date, p_to date)
returns table (on_date date, completed int, daily_completed int, xp int)
language sql stable security definer set search_path = public as $$
  select g::date,
         coalesce(c.n, 0)::int,
         coalesce(c.nd, 0)::int,
         coalesce(x.s, 0)::int
  from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g
  left join (
    select hc.completed_on d, count(*) n, count(*) filter (where h.frequency = 'daily') nd
    from habit_completions hc join habits h on h.id = hc.habit_id
    where hc.user_id = auth.uid() and hc.completed_on between p_from and p_to
    group by hc.completed_on
  ) c on c.d = g::date
  left join (
    select occurred_on d, sum(amount) s from xp_transactions
    where user_id = auth.uid() and occurred_on between p_from and p_to
    group by occurred_on
  ) x on x.d = g::date
  where auth.uid() is not null and p_to >= p_from and p_to - p_from <= 400
  order by 1;
$$;
revoke all on function public.get_daily_activity(date, date) from public, anon;
grant execute on function public.get_daily_activity(date, date) to authenticated;
