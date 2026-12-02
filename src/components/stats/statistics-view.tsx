"use client";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, CheckCheck, Flame, Zap } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { addDays, dow, fmt, localToday, MONTHS, parseDate, WD } from "@/lib/calendar";

type Row = { on_date: string; completed: number; daily_completed: number; xp: number };
type Stats = { total_xp: number; total_completed: number; current_streak: number; longest_streak: number };

const tip = { background: "rgb(var(--card))", border: "1px solid rgb(var(--line))", borderRadius: 8, fontSize: 12 };
const tick = { fill: "rgb(148,148,158)", fontSize: 11 };
const DAYS = 182; // 26 weeks

export function StatisticsView({ stats, dailyCount }: { stats: Stats; dailyCount: number }) {
  const supabase = useMemo(() => createClient(), []);
  const [today, setToday] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [period, setPeriod] = useState<7 | 30>(7);

  useEffect(() => { setToday(localToday()); }, []);
  useEffect(() => {
    if (!today) return;
    supabase.rpc("get_daily_activity", { p_from: addDays(today, -(DAYS - 1)), p_to: today }).then(({ data, error }) => {
      if (error) toast.error("Couldn't load statistics.");
      setRows((data ?? []) as Row[]);
    });
  }, [supabase, today]);

  const by = useMemo(() => new Map((rows ?? []).map((r) => [r.on_date, r])), [rows]);
  const pctOf = (d: string) => dailyCount ? Math.min(100, Math.round(((by.get(d)?.daily_completed ?? 0) / dailyCount) * 100)) : 0;

  const cards = [
    { label: "Total XP", value: stats.total_xp, icon: Zap },
    { label: "Habits completed", value: stats.total_completed, icon: CheckCheck },
    { label: "Current streak", value: `${stats.current_streak}d`, icon: Flame },
    { label: "Longest streak", value: `${stats.longest_streak}d`, icon: Award },
  ];

  if (!today || !rows) {
    return <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="card h-48 animate-pulse" />)}</div>;
  }

  const weekly = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
    .map((d) => ({ label: WD[dow(d)], completed: by.get(d)?.completed ?? 0 }));
  const t = parseDate(today);
  const monthly = Array.from({ length: t.getDate() }, (_, i) => {
    const d = fmt(t.getFullYear(), t.getMonth(), i + 1);
    return { day: i + 1, pct: pctOf(d) };
  });

  // Heatmap: columns are weeks (Sun–Sat), ending with the current week.
  const start = addDays(today, -(DAYS - 1) - dow(addDays(today, -(DAYS - 1))));
  const cols = Math.ceil((DAYS + dow(addDays(today, -(DAYS - 1)))) / 7);
  const max = Math.max(1, ...rows.map((r) => r.completed));

  function report(n: number) {
    const sum = (from: number) => {
      const ds = Array.from({ length: n }, (_, i) => addDays(today, from + i));
      const rs = ds.map((d) => ({ d, r: by.get(d) }));
      const best = rs.reduce((a, b) => ((b.r?.completed ?? 0) > (a.r?.completed ?? 0) ? b : a), rs[0]);
      return {
        avg: Math.round(ds.reduce((s, d) => s + pctOf(d), 0) / n),
        perfect: dailyCount ? rs.filter(({ r }) => (r?.daily_completed ?? 0) >= dailyCount).length : 0,
        xp: rs.reduce((s, { r }) => s + (r?.xp ?? 0), 0),
        active: rs.filter(({ r }) => (r?.completed ?? 0) > 0).length,
        best: (best.r?.completed ?? 0) > 0 ? best.d : null,
        total: rs.reduce((s, { r }) => s + (r?.completed ?? 0), 0),
      };
    };
    return { cur: sum(-(n - 1)), prev: sum(-(2 * n - 1)) };
  }
  const rep = report(period);
  const delta = rep.cur.avg - rep.prev.avg;
  const fmtDay = (d: string) => `${WD[dow(d)]}, ${parseDate(d).getDate()} ${MONTHS[parseDate(d).getMonth()].slice(0, 3)}`;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card p-4">
            <div className="flex items-center gap-2 text-xs text-muted"><Icon className="h-4 w-4" />{label}</div>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-semibold">Weekly activity <span className="font-normal text-muted">· habits per day</span></h2>
          <div className="h-52 text-accent">
            <ResponsiveContainer>
              <BarChart data={weekly}>
                <CartesianGrid vertical={false} stroke="rgb(148,148,158)" strokeOpacity={0.15} />
                <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} width={28} />
                <Tooltip contentStyle={tip} cursor={{ fill: "rgb(148,148,158)", fillOpacity: 0.1 }} />
                <Bar dataKey="completed" name="Completed" fill="currentColor" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-semibold">Monthly progress <span className="font-normal text-muted">· {MONTHS[t.getMonth()]} daily %</span></h2>
          <div className="h-52 text-accent">
            <ResponsiveContainer>
              <AreaChart data={monthly}>
                <CartesianGrid vertical={false} stroke="rgb(148,148,158)" strokeOpacity={0.15} />
                <XAxis dataKey="day" tick={tick} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={tick} axisLine={false} tickLine={false} width={32} unit="%" />
                <Tooltip contentStyle={tip} />
                <Area type="monotone" dataKey="pct" name="Completion %" stroke="currentColor" fill="currentColor" fillOpacity={0.15} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card p-4">
        <h2 className="mb-3 text-sm font-semibold">Consistency heatmap <span className="font-normal text-muted">· last 26 weeks</span></h2>
        <div className="overflow-x-auto pb-1">
          <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
            {Array.from({ length: cols * 7 }, (_, i) => {
              const d = addDays(start, i);
              if (d > today || d < addDays(today, -(DAYS - 1))) return <div key={i} className="h-3.5 w-3.5" />;
              const c = by.get(d)?.completed ?? 0;
              return (
                <div key={i} title={`${d}: ${c} completed`} className="h-3.5 w-3.5 rounded-[3px] bg-fg/10"
                  style={c > 0 ? { backgroundColor: `rgb(var(--accent) / ${(0.25 + 0.75 * (c / max)).toFixed(2)})` } : undefined} />
              );
            })}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
          Less <span className="h-3 w-3 rounded-[3px] bg-fg/10" />
          {[0.35, 0.55, 0.8, 1].map((a) => <span key={a} className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: `rgb(var(--accent) / ${a})` }} />)} More
        </div>
      </div>

      <div className="card p-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">{period === 7 ? "Weekly" : "Monthly"} report <span className="font-normal text-muted">· last {period} days</span></h2>
          <div className="flex gap-1">
            {([7, 30] as const).map((n) => (
              <button key={n} onClick={() => setPeriod(n)} className={`btn !px-3 !py-1 ${period === n ? "bg-fg/10" : ""}`}>{n === 7 ? "Week" : "Month"}</button>
            ))}
          </div>
        </div>
        {rep.cur.total === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No activity in this period yet. Check off a habit to get started.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
              <div><p className="text-xs text-muted">Avg completion</p><p className="text-xl font-semibold">{rep.cur.avg}%</p></div>
              <div><p className="text-xs text-muted">Perfect days</p><p className="text-xl font-semibold">{rep.cur.perfect}</p></div>
              <div><p className="text-xs text-muted">Active days</p><p className="text-xl font-semibold">{rep.cur.active}/{period}</p></div>
              <div><p className="text-xs text-muted">XP earned</p><p className="text-xl font-semibold">{rep.cur.xp}</p></div>
              <div><p className="text-xs text-muted">Best day</p><p className="text-xl font-semibold">{rep.cur.best ? fmtDay(rep.cur.best) : "—"}</p></div>
            </div>
            <p className="mt-4 text-sm text-muted">
              {delta === 0 ? "Same completion rate as the previous period."
                : `${Math.abs(delta)} points ${delta > 0 ? "higher" : "lower"} than the previous ${period} days (${rep.prev.avg}%).`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
