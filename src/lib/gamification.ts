// Display-only helpers. The server (SQL functions) is the source of truth for XP.
export const xpForLevel = (n: number) => 25 * (n - 1) * (n + 2);

export const RANKS = [
  { name: "Beginner", minXp: 0, icon: "Sprout" },
  { name: "Apprentice", minXp: 250, icon: "Hammer" },
  { name: "Disciplined", minXp: 700, icon: "Target" },
  { name: "Consistent", minXp: 1500, icon: "Repeat" },
  { name: "Elite", minXp: 3000, icon: "Shield" },
  { name: "Master", minXp: 5500, icon: "Swords" },
  { name: "Grandmaster", minXp: 9000, icon: "Crown" },
  { name: "Legend", minXp: 15000, icon: "Flame" },
] as const;

export function getRank(xp: number) {
  let i = 0;
  RANKS.forEach((r, idx) => { if (xp >= r.minXp) i = idx; });
  const next = RANKS[i + 1] ?? null;
  const pct = next ? ((xp - RANKS[i].minXp) / (next.minXp - RANKS[i].minXp)) * 100 : 100;
  return { current: RANKS[i], next, pct: Math.min(100, Math.max(0, pct)) };
}

export function levelProgress(level: number, xp: number) {
  const base = xpForLevel(level), top = xpForLevel(level + 1);
  return { base, top, pct: Math.min(100, ((xp - base) / (top - base)) * 100) };
}

// Distinct visual identity per rank (full class names so Tailwind keeps them).
export const RANK_STYLE: Record<string, string> = {
  Beginner: "text-zinc-400", Apprentice: "text-emerald-400", Disciplined: "text-sky-400",
  Consistent: "text-violet-400", Elite: "text-amber-400", Master: "text-rose-400",
  Grandmaster: "text-fuchsia-400", Legend: "text-orange-400",
};
