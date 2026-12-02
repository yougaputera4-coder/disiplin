"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { HabitIcon, ICON_CHOICES } from "@/components/habit-icon";
import { DIFF_XP, HABIT_COLS, type Habit } from "@/lib/types";

type Form = Omit<Habit, "id" | "sort_order">;
const EMPTY: Form = { name: "", icon: "Check", frequency: "daily", weekly_target: null, difficulty: "easy", xp_reward: 10 };

export function HabitManager({ initial, userId }: { initial: Habit[]; userId: string }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [habits, setHabits] = useState(initial);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Habit | null>(null);

  function openNew() { setForm(EMPTY); setEditing("new"); }
  function openEdit(h: Habit) {
    setForm({ name: h.name, icon: h.icon, frequency: h.frequency, weekly_target: h.weekly_target, difficulty: h.difficulty, xp_reward: h.xp_reward });
    setEditing(h.id);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const name = form.name.trim();
    const xp = Math.round(Number(form.xp_reward));
    if (name.length < 1 || name.length > 60) return toast.error("Name must be 1–60 characters.");
    if (!Number.isFinite(xp) || xp < 1 || xp > 100) return toast.error("XP reward must be between 1 and 100.");
    const target = form.frequency === "weekly" ? Math.min(7, Math.max(1, Number(form.weekly_target) || 3)) : null;
    const payload = { ...form, name, xp_reward: xp, weekly_target: target };

    setSaving(true);
    if (editing === "new") {
      const order = habits.reduce((m, h) => Math.max(m, h.sort_order), 0) + 1;
      const { data, error } = await supabase.from("habits")
        .insert({ ...payload, user_id: userId, sort_order: order }).select(HABIT_COLS).single();
      setSaving(false);
      if (error || !data) return toast.error("Couldn't add the habit.");
      setHabits([...habits, data as Habit]);
      toast.success("Habit added");
    } else {
      const { data, error } = await supabase.from("habits").update(payload).eq("id", editing).select(HABIT_COLS).single();
      setSaving(false);
      if (error || !data) return toast.error("Couldn't update the habit.");
      setHabits(habits.map((h) => (h.id === editing ? (data as Habit) : h)));
      toast.success("Habit updated");
    }
    setEditing(null);
    router.refresh();
  }

  // "Delete" archives the habit: it disappears everywhere but earned XP and history stay consistent.
  async function remove(h: Habit) {
    setToDelete(null);
    const { error } = await supabase.from("habits").update({ archived_at: new Date().toISOString() }).eq("id", h.id);
    if (error) return toast.error("Couldn't delete the habit.");
    setHabits(habits.filter((x) => x.id !== h.id));
    toast.success(`Deleted “${h.name}”`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Habits</h1>
          <p className="text-sm text-muted">{habits.length} active</p>
        </div>
        <button className="btn btn-primary" onClick={openNew}><Plus className="h-4 w-4" /> Add habit</button>
      </div>

      {editing && (
        <form onSubmit={save} className="card space-y-4 p-5">
          <h2 className="font-semibold">{editing === "new" ? "New habit" : "Edit habit"}</h2>
          <input className="input" placeholder="Habit name" maxLength={60} value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          <div>
            <p className="mb-2 text-xs text-muted">Icon</p>
            <div className="flex flex-wrap gap-1.5">
              {ICON_CHOICES.map((n) => (
                <button type="button" key={n} onClick={() => setForm({ ...form, icon: n })} aria-label={n}
                  className={`rounded-lg border p-2 transition ${form.icon === n ? "border-accent bg-accent/10" : "border-line hover:border-fg/40"}`}>
                  <HabitIcon name={n} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="text-xs text-muted">Frequency
              <select className="input mt-1" value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value as Form["frequency"] })}>
                <option value="daily">Daily</option><option value="weekly">Weekly</option>
              </select>
            </label>
            {form.frequency === "weekly" && (
              <label className="text-xs text-muted">Times per week
                <input type="number" min={1} max={7} className="input mt-1" value={form.weekly_target ?? 3}
                  onChange={(e) => setForm({ ...form, weekly_target: Number(e.target.value) })} />
              </label>
            )}
            <label className="text-xs text-muted">Difficulty
              <select className="input mt-1" value={form.difficulty}
                onChange={(e) => { const d = e.target.value as Form["difficulty"]; setForm({ ...form, difficulty: d, xp_reward: DIFF_XP[d] }); }}>
                <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </select>
            </label>
            <label className="text-xs text-muted">XP reward (1–100)
              <input type="number" min={1} max={100} className="input mt-1" value={form.xp_reward}
                onChange={(e) => setForm({ ...form, xp_reward: Number(e.target.value) })} />
            </label>
          </div>
          <p className="text-xs text-muted">Only daily habits count toward your daily streak. Weekly habits still earn XP.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
            <button disabled={saving} className="btn btn-primary">{saving ? "Saving…" : "Save"}</button>
          </div>
        </form>
      )}

      {habits.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">No habits yet. Add one to start earning XP.</div>
      ) : (
        <ul className="card divide-y divide-line">
          {habits.map((h) => (
            <li key={h.id} className="flex items-center gap-3 p-3">
              <HabitIcon name={h.icon} className="h-4 w-4 text-muted" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{h.name}</p>
                <p className="text-xs text-muted">
                  {h.frequency === "weekly" ? `${h.weekly_target ?? 3}× / week` : "Daily"} · {h.difficulty} · {h.xp_reward} XP
                </p>
              </div>
              <button className="btn !px-2" onClick={() => openEdit(h)} aria-label={`Edit ${h.name}`}><Pencil className="h-4 w-4" /></button>
              <button className="btn !px-2" onClick={() => setToDelete(h)} aria-label={`Delete ${h.name}`}><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}

      {toDelete && (
        <ConfirmDialog title={`Delete “${toDelete.name}”?`}
          body="It will be removed from your tracker. XP you already earned from it is kept."
          onConfirm={() => remove(toDelete)} onCancel={() => setToDelete(null)} />
      )}
    </div>
  );
}
