import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { HabitIcon } from "@/components/habit-icon";
import { getRank, RANK_STYLE } from "@/lib/gamification";

type Row = { pos: number; user_id: string; display_name: string; avatar_url: string | null; total_xp: number; level: number; rank_name: string };

export default async function LeaderboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data }, { data: myPos }] = await Promise.all([
    supabase.rpc("get_leaderboard", { p_limit: 50 }),
    supabase.rpc("get_my_position"),
  ]);
  const rows = (data ?? []) as Row[];
  const inList = rows.some((r) => r.user_id === user.id);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Leaderboard</h1>
          <p className="text-sm text-muted">Global ranking by total XP</p>
        </div>
        {myPos != null && <p className="text-sm">Your position: <b>#{String(myPos)}</b></p>}
      </div>
      {rows.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">No players yet.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs text-muted">
              <tr><th className="p-3">#</th><th className="p-3">Player</th><th className="p-3">Rank</th><th className="p-3 text-right">Level</th><th className="p-3 text-right">XP</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const me = r.user_id === user.id;
                const rk = getRank(r.total_xp).current;
                return (
                  <tr key={r.user_id} className={`border-b border-line/60 last:border-0 ${me ? "bg-accent/10" : ""}`}>
                    <td className="p-3 font-semibold">{r.pos}</td>
                    <td className="p-3">{r.display_name}{me && <span className="ml-2 text-xs text-accent">you</span>}</td>
                    <td className={`p-3 ${RANK_STYLE[rk.name]}`}><span className="inline-flex items-center gap-1.5"><HabitIcon name={rk.icon} className="h-4 w-4" />{r.rank_name}</span></td>
                    <td className="p-3 text-right">{r.level}</td>
                    <td className="p-3 text-right font-medium">{r.total_xp}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!inList && myPos != null && <p className="text-center text-xs text-muted">You are outside the top 50 — keep going!</p>}
    </div>
  );
}
