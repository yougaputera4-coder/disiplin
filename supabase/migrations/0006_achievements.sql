-- Achievements are unlocked by the server only (no client writes).
create table public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null check (code in ('first_habit','streak_7','streak_30','habits_100','first_level_up','elite_rank')),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, code)
);
alter table public.user_achievements enable row level security;
create policy "own achievements read" on public.user_achievements for select using (user_id = auth.uid());
grant select on public.user_achievements to authenticated;

create function public.sync_achievements() returns text[]
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  s user_statistics%rowtype;
  new_codes text[] := '{}';
  c text;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  select * into s from user_statistics where user_id = uid;
  if not found then return new_codes; end if;

  for c in
    select v.code from (values
      ('first_habit',   s.total_completed >= 1),
      ('streak_7',      s.longest_streak  >= 7),
      ('streak_30',     s.longest_streak  >= 30),
      ('habits_100',    s.total_completed >= 100),
      ('first_level_up',s.level           >= 2),
      ('elite_rank',    s.total_xp        >= 3000)
    ) as v(code, ok) where v.ok
  loop
    insert into user_achievements(user_id, code) values (uid, c) on conflict do nothing;
    if found then new_codes := new_codes || c; end if;
  end loop;
  return new_codes;
end $$;
revoke all on function public.sync_achievements() from public, anon;
grant execute on function public.sync_achievements() to authenticated;
