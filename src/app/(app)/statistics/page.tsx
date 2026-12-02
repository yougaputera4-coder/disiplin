import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StatisticsView } from "@/components/stats/statistics-view";

export default async function StatisticsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: stats }, { count }] = await Promise.all([
    supabase.from("user_statistics").select("total_xp,total_completed,current_streak,longest_streak").eq("user_id", user.id).single(),
    supabase.from("habits").select("id", { count: "exact", head: true }).is("archived_at", null).eq("frequency", "daily"),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Statistics</h1>
      <StatisticsView
        stats={stats ?? { total_xp: 0, total_completed: 0, current_streak: 0, longest_streak: 0 }}
        dailyCount={count ?? 0}
      />
    </div>
  );
}
