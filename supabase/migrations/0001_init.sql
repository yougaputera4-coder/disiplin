-- Consistency Tracker: initial schema
-- Run in Supabase SQL Editor, or via `supabase db push`.

-- ───────────── TABLES ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player' check (char_length(display_name) between 1 and 40),
  avatar_url text,
  daily_goal_pct int not null default 80 check (daily_goal_pct between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  icon text not null default 'Check',               -- lucide-react icon name
  frequency text not null default 'daily' check (frequency in ('daily','weekly')),
  weekly_target int check (weekly_target between 1 and 7),
  difficulty text not null default 'easy' check (difficulty in ('easy','medium','hard')),
  xp_reward int not null default 10 check (xp_reward between 1 and 100),
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index habits_user_idx on public.habits(user_id) where archived_at is null;

create table public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  completed_on date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, completed_on)                    -- no duplicate completions
);
create index completions_user_date_idx on public.habit_completions(user_id, completed_on);

create table public.xp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null,
  reason text not null check (reason in ('habit','daily_all','streak_7')),
  habit_id uuid references public.habits(id) on delete set null,
  occurred_on date not null,
  dedupe_key text not null,                          -- e.g. habit:<id>:<date>, daily_all:<date>
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)                       -- XP can never be granted twice
);
create index xp_user_idx on public.xp_transactions(user_id, occurred_on);

create table public.user_statistics (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  total_xp int not null default 0 check (total_xp >= 0),
  level int not null default 1,
  total_completed int not null default 0,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  updated_at timestamptz not null default now()
);
create index stats_xp_idx on public.user_statistics(total_xp desc);

-- ───────────── ROW LEVEL SECURITY ─────────────
alter table public.profiles          enable row level security;
alter table public.habits            enable row level security;
alter table public.habit_completions enable row level security;
alter table public.xp_transactions   enable row level security;
alter table public.user_statistics   enable row level security;

create policy "own profile read"   on public.profiles for select using (id = auth.uid());
create policy "own profile update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "own habits" on public.habits for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Read-only from clients: all writes go through toggle_habit_completion()
create policy "own completions read" on public.habit_completions for select using (user_id = auth.uid());
create policy "own xp read"          on public.xp_transactions   for select using (user_id = auth.uid());
create policy "own stats read"       on public.user_statistics   for select using (user_id = auth.uid());

-- ───────────── LEVEL / RANK LOGIC ─────────────
-- XP needed for level n = 25*(n-1)*(n+2): 0, 100, 250, 450, 700, 1000, ...
create function public.level_for_xp(xp int) returns int
language sql immutable as $$
  select greatest(1, floor((-1 + sqrt(9 + 4.0 * xp / 25)) / 2)::int);
$$;

create function public.rank_for_xp(xp int) returns text
language sql immutable as $$
  select case
    when xp >= 15000 then 'Legend'
    when xp >= 9000  then 'Grandmaster'
    when xp >= 5500  then 'Master'
    when xp >= 3000  then 'Elite'
    when xp >= 1500  then 'Consistent'
    when xp >= 700   then 'Disciplined'
    when xp >= 250   then 'Apprentice'
    else 'Beginner' end;
$$;

-- ───────────── STREAK HELPERS ─────────────
-- A day "counts" when completed daily habits >= daily goal % of active daily habits.
create function public.day_met(uid uuid, d date) returns boolean
language sql stable security definer set search_path = public as $$
  with t as (
    select count(*) n from habits
    where user_id = uid and frequency = 'daily' and archived_at is null
  ), c as (
    select count(*) n from habit_completions hc join habits h on h.id = hc.habit_id
    where hc.user_id = uid and hc.completed_on = d and h.frequency = 'daily'
  )
  select t.n > 0 and c.n >= ceil((select daily_goal_pct from profiles where id = uid) / 100.0 * t.n)
  from t, c;
$$;

create function public.streak_ending(uid uuid, d date) returns int
language plpgsql stable security definer set search_path = public as $$
declare n int := 0;
begin
  while n < 3650 and day_met(uid, d - n) loop n := n + 1; end loop;
  return n;
end $$;

-- ───────────── CORE: TOGGLE COMPLETION (server-side XP) ─────────────
create function public.toggle_habit_completion(p_habit_id uuid, p_date date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  h habits%rowtype;
  old_level int; new_level int; old_xp int; new_xp int;
  completed boolean; streak int; best int; today date := (now() at time zone 'utc')::date;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  if p_date > today + 1 then raise exception 'cannot complete future dates'; end if;
  select * into h from habits where id = p_habit_id and user_id = uid and archived_at is null;
  if not found then raise exception 'habit not found'; end if;

  perform 1 from user_statistics where user_id = uid for update;   -- serialize per user
  select total_xp, level into old_xp, old_level from user_statistics where user_id = uid;

  if exists (select 1 from habit_completions where habit_id = p_habit_id and completed_on = p_date) then
    delete from habit_completions where habit_id = p_habit_id and completed_on = p_date;
    delete from xp_transactions where user_id = uid and dedupe_key = 'habit:' || p_habit_id || ':' || p_date;
    completed := false;
  else
    insert into habit_completions(user_id, habit_id, completed_on) values (uid, p_habit_id, p_date);
    insert into xp_transactions(user_id, amount, reason, habit_id, occurred_on, dedupe_key)
      values (uid, h.xp_reward, 'habit', p_habit_id, p_date, 'habit:' || p_habit_id || ':' || p_date)
      on conflict do nothing;
    completed := true;
  end if;

  -- Re-evaluate day bonuses from scratch (reverses them when no longer earned)
  delete from xp_transactions where user_id = uid
    and dedupe_key in ('daily_all:' || p_date, 'streak_7:' || p_date);

  if (select count(*) from habits where user_id = uid and frequency = 'daily' and archived_at is null) > 0
     and not exists (
       select 1 from habits hb where hb.user_id = uid and hb.frequency = 'daily' and hb.archived_at is null
       and not exists (select 1 from habit_completions c where c.habit_id = hb.id and c.completed_on = p_date)
     ) then
    insert into xp_transactions(user_id, amount, reason, occurred_on, dedupe_key)
      values (uid, 50, 'daily_all', p_date, 'daily_all:' || p_date);
  end if;

  streak := streak_ending(uid, p_date);
  if streak > 0 and streak % 7 = 0 then
    insert into xp_transactions(user_id, amount, reason, occurred_on, dedupe_key)
      values (uid, 100, 'streak_7', p_date, 'streak_7:' || p_date);
  end if;

  -- Recompute stats from the ledger (single source of truth)
  select coalesce(sum(amount), 0) into new_xp from xp_transactions where user_id = uid;
  new_level := level_for_xp(new_xp);
  streak := case when day_met(uid, today) then streak_ending(uid, today) else streak_ending(uid, today - 1) end;

  update user_statistics set
    total_xp = new_xp,
    level = new_level,
    total_completed = (select count(*) from habit_completions where user_id = uid),
    current_streak = streak,
    longest_streak = greatest(longest_streak, streak),
    updated_at = now()
  where user_id = uid
  returning longest_streak into best;

  return jsonb_build_object(
    'completed', completed, 'xp_delta', new_xp - old_xp, 'total_xp', new_xp,
    'level', new_level, 'leveled_up', new_level > old_level,
    'rank', rank_for_xp(new_xp), 'current_streak', streak, 'longest_streak', best);
end $$;

revoke all on function public.toggle_habit_completion(uuid, date) from public, anon;
grant execute on function public.toggle_habit_completion(uuid, date) to authenticated;

-- ───────────── LEADERBOARD (exposes only safe columns) ─────────────
create function public.get_leaderboard(p_limit int default 50)
returns table (pos bigint, user_id uuid, display_name text, avatar_url text,
               total_xp int, level int, rank_name text)
language sql stable security definer set search_path = public as $$
  select row_number() over (order by s.total_xp desc, s.user_id), s.user_id, p.display_name,
         p.avatar_url, s.total_xp, s.level, rank_for_xp(s.total_xp)
  from user_statistics s join profiles p on p.id = s.user_id
  order by s.total_xp desc, s.user_id limit least(p_limit, 100);
$$;

create function public.get_my_position() returns bigint
language sql stable security definer set search_path = public as $$
  select 1 + count(*) from user_statistics o
  where o.total_xp > (select total_xp from user_statistics where user_id = auth.uid());
$$;

revoke all on function public.get_leaderboard(int), public.get_my_position() from public, anon;
grant execute on function public.get_leaderboard(int), public.get_my_position() to authenticated;

-- ───────────── NEW USER BOOTSTRAP + DEFAULT HABITS ─────────────
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, display_name)
    values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1), 'Player'));
  insert into user_statistics(user_id) values (new.id);
  insert into habits(user_id, name, icon, difficulty, xp_reward, sort_order)
  select new.id, v.name, v.icon, v.diff, v.xp, v.ord from (values
    ('Wake up at 05:00','AlarmClock','medium',20,1), ('Work out','Dumbbell','hard',30,2),
    ('Reading / Learning','BookOpen','easy',10,3), ('Day Planning','CalendarCheck','easy',10,4),
    ('No Gooning','Ban','medium',20,5), ('Project Work','Briefcase','hard',30,6),
    ('No Alcohol','WineOff','medium',20,7), ('Social Media Detox','PhoneOff','medium',20,8),
    ('Goal Journaling','NotebookPen','easy',10,9), ('Cold Shower','Snowflake','hard',30,10),
    ('10k Steps','Footprints','medium',20,11), ('Plan Tomorrow','ListTodo','easy',10,12)
  ) as v(name, icon, diff, xp, ord);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
