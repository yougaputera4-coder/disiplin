import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { HabitManager } from "@/components/tracker/habit-manager";
import { HABIT_COLS, type Habit } from "@/lib/types";

export default async function HabitsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("habits").select(HABIT_COLS)
    .is("archived_at", null).order("sort_order");
  return <HabitManager initial={(data ?? []) as Habit[]} userId={user.id} />;
}
