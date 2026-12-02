import { redirect } from "next/navigation";
import { Flame, Trophy, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRank, levelProgress, RANK_STYLE } from "@/lib/gamification";
import { HabitIcon } from "@/components/habit-icon";
import { DailyQuote } from "@/components/daily-quote";
import { HabitTracker } from "@/components/tracker/habit-tracker";
import { HABIT_COLS, type Habit } from "@/lib/types";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: stats }, { data: habits }] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).single(),
    supabase.from("user_statistics").select("*").eq("user_id", user.id).single(),
    supabase.from("habits").select(HABIT_COLS).is("archived_at", null).order("sort_order"),
  ]);

  const xp = stats?.total_xp ?? 0;
  const level = stats?.level ?? 1;
  const rank = getRank(xp);
  const lp = levelProgress(level, xp);
  const hour = new Date().getUTCHours() + 7; // Asia/Jakarta; Phase 3 uses the user's timezone
  const greeting = hour % 24 < 12 ? "Good morning" : hour % 24 < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{greeting}, {profile?.display_name ?? "there"}</h1>
        <p className="text-sm text-muted">{new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
      </div>
      <DailyQuote />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center gap-2 text-sm text-muted"><Trophy className="h-4 w-4" /> Rank</div>
          <p className={`mt-2 flex items-center gap-2 text-2xl font-semibold ${RANK_STYLE[rank.current.name]}`}><HabitIcon name={rank.current.icon} className="h-6 w-6" />{rank.current.name}</p>
          <div className="mt-3 h-1.5 rounded-full bg-fg/10"><div className="h-full rounded-full bg-accent" style={{ width: `${rank.pct}%` }} /></div>
          <p className="mt-2 text-xs text-muted">{rank.next ? `${rank.next.minXp - xp} XP to ${rank.next.name}` : "Max rank reached"}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 text-sm text-muted"><Zap className="h-4 w-4" /> Level {level}</div>
          <p className="mt-2 text-2xl font-semibold">{xp} XP</p>
          <div className="mt-3 h-1.5 rounded-full bg-fg/10"><div className="h-full rounded-full bg-accent" style={{ width: `${lp.pct}%` }} /></div>
          <p className="mt-2 text-xs text-muted">{lp.top - xp} XP to level {level + 1}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 text-sm text-muted"><Flame className="h-4 w-4 text-accent" /> Streak</div>
          <p className="mt-2 text-2xl font-semibold">{stats?.current_streak ?? 0} days</p>
          <p className="mt-5 text-xs text-muted">Longest: {stats?.longest_streak ?? 0} days</p>
        </div>
      </div>
      <HabitTracker habits={(habits ?? []) as Habit[]} />
    </div>
  );
}
