-- Rename the default habit Gym -> Work out (new users + existing accounts).
create or replace function public.handle_new_user() returns trigger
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

update public.habits set name = 'Work out' where name = 'Gym';
