"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

export function ProfileForm({ userId, name, goal }: { userId: string; name: string; goal: number }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [displayName, setDisplayName] = useState(name);
  const [dailyGoal, setDailyGoal] = useState(goal);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const n = displayName.trim();
    const g = Math.round(dailyGoal);
    if (n.length < 1 || n.length > 40) return toast.error("Name must be 1–40 characters.");
    if (!(g >= 1 && g <= 100)) return toast.error("Daily goal must be between 1 and 100%.");
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ display_name: n, daily_goal_pct: g }).eq("id", userId);
    setSaving(false);
    if (error) return toast.error(`Couldn't save: ${error.message}`);
    toast.success("Profile updated");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="card space-y-4 p-5">
      <label className="block text-xs text-muted">Display name
        <input className="input mt-1" maxLength={40} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      </label>
      <label className="block text-xs text-muted">Daily goal: {dailyGoal}% of daily habits keeps your streak alive
        <input type="range" min={1} max={100} value={dailyGoal} onChange={(e) => setDailyGoal(Number(e.target.value))} className="mt-2 w-full accent-[rgb(var(--accent))]" />
      </label>
      <button disabled={saving} className="btn btn-primary">{saving ? "Saving…" : "Save changes"}</button>
    </form>
  );
}
