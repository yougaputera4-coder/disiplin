export const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
export const WD = ["Su","Mo","Tu","We","Th","Fr","Sa"];
const pad = (n: number) => String(n).padStart(2, "0");
export const fmt = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export function localToday() {
  const d = new Date();
  return fmt(d.getFullYear(), d.getMonth(), d.getDate());
}

export type Day = { date: string; day: number; wd: number; week: number };

// Weeks start on Sunday (like the reference image). m is 0-based.
export function getMonthDays(y: number, m: number): Day[] {
  const n = new Date(y, m + 1, 0).getDate();
  const first = new Date(y, m, 1).getDay();
  return Array.from({ length: n }, (_, i) => ({
    date: fmt(y, m, i + 1), day: i + 1, wd: (first + i) % 7, week: Math.floor((first + i) / 7),
  }));
}

export function parseDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(s: string, n: number) {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return fmt(d.getFullYear(), d.getMonth(), d.getDate());
}
export const dow = (s: string) => parseDate(s).getDay();
