import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { HabitIcon } from "@/components/habit-icon";
import { ProfileForm } from "@/components/profile/profile-form";
import { ACHIEVEMENTS } from "@/lib/achievements";

type Hist = { completed_on: string; habits: { name: string; icon: string } | { name: string; icon: string }[] | null };

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: ach }, { data: hist }] = await Promise.all([
    supabase.from("profiles").select("display_name,daily_goal_pct,created_at").eq("id", user.id).single(),
    supabase.from("user_achievements").select("code,unlocked_at"),
    supabase.from("habit_completions").select("completed_on, habits(name, icon)")
      .order("completed_on", { ascending: false }).order("created_at", { ascending: false }).limit(30),
  ]);
  const unlocked = new Map((ach ?? []).map((a) => [a.code, a.unlocked_at as string]));
  const history = (hist ?? []) as Hist[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="text-sm text-muted">{user.email} · member since {new Date(profile?.created_at ?? Date.now()).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
      </div>

      <ProfileForm userId={user.id} name={profile?.display_name ?? ""} goal={profile?.daily_goal_pct ?? 80} />

      <section>
        <h2 className="mb-3 text-sm font-semibold">Achievements <span className="font-normal text-muted">· {unlocked.size}/{ACHIEVEMENTS.length}</span></h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const at = unlocked.get(a.code);
            return (
              <div key={a.code} className={`card flex items-center gap-3 p-4 ${at ? "" : "opacity-50"}`}>
                <div className={`rounded-lg p-2 ${at ? "bg-accent/15 text-accent" : "bg-fg/10 text-muted"}`}>
                  {at ? <HabitIcon name={a.icon} className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-muted">{at ? `Unlocked ${new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : a.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Recent completions</h2>
        {history.length === 0 ? (
          <div className="card p-8 text-center text-sm text-muted">Nothing here yet. Complete a habit and it will show up.</div>
        ) : (
          <ul className="card divide-y divide-line">
            {history.map((h, i) => {
              const hb = Array.isArray(h.habits) ? h.habits[0] : h.habits;
              return (
                <li key={i} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <HabitIcon name={hb?.icon ?? "Check"} className="h-4 w-4 text-muted" />
                  <span className="flex-1 truncate">{hb?.name ?? "Deleted habit"}</span>
                  <span className="text-xs text-muted">{h.completed_on}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
