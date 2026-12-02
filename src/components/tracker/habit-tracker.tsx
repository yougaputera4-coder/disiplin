"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { fmt, getMonthDays, localToday, MONTHS, WD } from "@/lib/calendar";
import { HabitIcon } from "@/components/habit-icon";
import type { Habit } from "@/lib/types";
import { achievementTitle } from "@/lib/achievements";

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export function HabitTracker({ habits }: { habits: Habit[] }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [today, setToday] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [done, setDone] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [pop, setPop] = useState<{ key: string; xp: number } | null>(null);
  const pending = useRef(new Set<string>());

  useEffect(() => { setToday(localToday()); }, []);

  const days = useMemo(() => getMonthDays(year, month), [year, month]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    supabase.from("habit_completions").select("habit_id,completed_on")
      .gte("completed_on", fmt(year, month, 1)).lte("completed_on", fmt(year, month, days.length))
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) { console.error("load completions:", error); toast.error(`Couldn't load your progress: ${error.message}`); }
        setDone(new Set((data ?? []).map((r) => `${r.habit_id}|${r.completed_on}`)));
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [supabase, year, month, days.length]);

  const dailyHabits = habits.filter((h) => h.frequency === "daily");
  const dayPct = (date: string) =>
    pct(dailyHabits.filter((h) => done.has(`${h.id}|${date}`)).length, dailyHabits.length);

  const counted = days.filter((d) => today !== "" && d.date <= today);
  const monthPct = pct(
    counted.reduce((s, d) => s + dailyHabits.filter((h) => done.has(`${h.id}|${d.date}`)).length, 0),
    counted.length * dailyHabits.length
  );
  const todayDay = days.find((d) => d.date === today);
  const weekIdx = todayDay ? todayDay.week : days[days.length - 1].week;
  const weekDays = days.filter((d) => d.week === weekIdx && d.date <= (today || "9999"));
  const weekPct = pct(
    weekDays.reduce((s, d) => s + dailyHabits.filter((h) => done.has(`${h.id}|${d.date}`)).length, 0),
    weekDays.length * dailyHabits.length
  );
  const totalChecks = done.size;

  const weeks = useMemo(() => {
    const out: { week: number; span: number }[] = [];
    days.forEach((d) => {
      const last = out[out.length - 1];
      if (last && last.week === d.week) last.span++; else out.push({ week: d.week, span: 1 });
    });
    return out;
  }, [days]);

  function shift(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear()); setMonth(d.getMonth());
  }

  async function toggle(h: Habit, date: string) {
    const key = `${h.id}|${date}`;
    if (pending.current.has(key)) return;
    pending.current.add(key);
    const was = done.has(key);
    const apply = (on: boolean) => setDone((p) => { const n = new Set(p); on ? n.add(key) : n.delete(key); return n; });
    apply(!was); // optimistic

    const { data, error } = await supabase.rpc("toggle_habit_completion", { p_habit_id: h.id, p_date: date });
    pending.current.delete(key);
    if (error || !data) {
      apply(was);
      console.error("toggle:", error);
      toast.error(`Couldn't save: ${error?.message ?? "no response"}`);
      return;
    }
    apply(data.completed); // server is the source of truth
    if (data.xp_delta > 0) {
      setPop({ key, xp: data.xp_delta });
      setTimeout(() => setPop(null), 1000);
      toast.success(`+${data.xp_delta} XP`, { description: h.name, duration: 1800 });
    } else if (data.xp_delta < 0) {
      toast(`${data.xp_delta} XP`, { description: `Undid ${h.name}`, duration: 1800 });
    }
    if (data.leveled_up) {
      toast.success(`Level up! You are now level ${data.level}`, { description: `Rank: ${data.rank}`, duration: 6000 });
    }
    if (data.xp_delta > 0) {
      const { data: unlocked } = await supabase.rpc("sync_achievements");
      (unlocked as string[] | null)?.forEach((c) =>
        toast.success(`Achievement unlocked: ${achievementTitle(c)}`, { duration: 6000 }));
    }
    router.refresh();
  }

  const years = Array.from({ length: 4 }, (_, i) => new Date().getFullYear() - 2 + i);

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <div className="flex items-center gap-1">
          <button className="btn !px-2" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
          <select className="input !w-auto" value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="Month">
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
          <select className="input !w-auto" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button className="btn !px-2" onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="flex flex-1 flex-wrap gap-x-5 gap-y-1 text-sm">
          <span><span className="text-muted">Week </span><b>{weekPct}%</b></span>
          <span><span className="text-muted">Month </span><b>{monthPct}%</b></span>
          <span><span className="text-muted">Checks </span><b>{totalChecks}</b></span>
        </div>
        <Link href="/habits" className="btn"><Settings2 className="h-4 w-4" /> Manage habits</Link>
      </div>

      {habits.length === 0 ? (
        <div className="p-10 text-center text-sm text-muted">
          No habits yet. <Link href="/habits" className="text-fg underline">Add your first habit</Link>.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-max min-w-full border-collapse text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-[180px] border-b border-r border-line bg-card p-3 text-left text-sm font-semibold" rowSpan={3}>My Habits</th>
                {weeks.map((w) => (
                  <th key={w.week} colSpan={w.span} className="border-b border-l border-line px-1 py-1 text-center font-medium text-muted">Week {w.week + 1}</th>
                ))}
              </tr>
              <tr>{days.map((d) => <th key={d.date} className={`w-8 min-w-8 py-1 font-normal text-muted ${d.date === today ? "bg-accent/10 text-fg" : ""}`}>{WD[d.wd]}</th>)}</tr>
              <tr>{days.map((d) => <th key={d.date} className={`border-b border-line py-1 font-semibold ${d.date === today ? "bg-accent/10 text-accent" : ""}`}>{d.day}</th>)}</tr>
            </thead>
            <tbody>
              {habits.map((h) => (
                <tr key={h.id} className="group">
                  <td className="sticky left-0 z-10 border-b border-r border-line bg-card px-3 py-1.5">
                    <div className="flex items-center gap-2">
                      <HabitIcon name={h.icon} className="h-4 w-4 shrink-0 text-muted" />
                      <span className="truncate text-sm">{h.name}</span>
                      <span className="ml-auto text-[10px] text-muted">{h.xp_reward}xp</span>
                    </div>
                  </td>
                  {days.map((d) => {
                    const key = `${h.id}|${d.date}`;
                    const on = done.has(key);
                    const future = today === "" || d.date > today;
                    return (
                      <td key={d.date} className={`relative border-b border-line/60 p-0.5 text-center ${d.date === today ? "bg-accent/5" : ""}`}>
                        {loading ? <div className="mx-auto h-6 w-6 animate-pulse rounded bg-fg/10" /> : (
                          <button
                            disabled={future}
                            onClick={() => toggle(h, d.date)}
                            aria-label={`${h.name} on ${d.date}`}
                            aria-pressed={on}
                            className={`mx-auto flex h-6 w-6 items-center justify-center rounded border transition ${
                              on ? "border-transparent bg-accent text-bg scale-100" : "border-line hover:border-fg/50"
                            } ${future ? "cursor-not-allowed opacity-30" : ""}`}
                          >
                            {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                          </button>
                        )}
                        {pop?.key === key && <span className="xp-pop pointer-events-none absolute left-1/2 top-0 z-20 text-xs font-bold text-accent">+{pop.xp}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="sticky left-0 z-10 border-r border-line bg-card px-3 py-2 text-sm font-semibold">Daily completion</td>
                {days.map((d) => (
                  <td key={d.date} className="px-0.5 py-2 text-center text-[10px] text-muted">{loading ? "" : dayPct(d.date)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
