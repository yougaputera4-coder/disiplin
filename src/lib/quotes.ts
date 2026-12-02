export const QUOTES = [
  "Small steps, repeated daily, beat big efforts made rarely.",
  "You don't need motivation. You need the next tiny action.",
  "Show up today. Future you is watching.",
  "A streak is just a decision you keep making.",
  "Discipline is choosing what you want most over what you want now.",
  "Progress is quiet. Keep going anyway.",
  "One checked box is proof you can do the next one.",
  "Consistency turns ordinary days into extraordinary results.",
  "Don't break the chain. Even a small win counts.",
  "Your habits are votes for the person you're becoming.",
  "Start before you feel ready.",
  "The best day to begin was yesterday. The next best is right now.",
  "Make it easy, make it daily, make it count.",
  "Missed a day? Fine. Never miss twice.",
  "Strong routines build strong people.",
  "Energy follows action, not the other way around.",
  "Be the person who does it even when it's boring.",
  "Every level starts with a single XP.",
  "Today's effort is tomorrow's baseline.",
  "Focus on the system, and the goals take care of themselves.",
  "Hard days build the habit that easy days can't.",
  "Win the morning, steer the day.",
  "You are one good day away from momentum.",
  "Keep promises to yourself. That's where confidence comes from.",
  "Done beats perfect, every single time.",
  "Trade one distraction for one meaningful action.",
  "Rest is part of the plan. Quitting isn't.",
  "Your future is built from what you repeat.",
  "Lower the bar, keep the streak, raise it later.",
  "Another day, another chance to level up.",
  "Be proud of showing up, not just of the results.",
];
export function quoteForDate(d: Date) {
  const start = new Date(d.getFullYear(), 0, 0);
  const day = Math.floor((d.getTime() - start.getTime()) / 86400000);
  return QUOTES[day % QUOTES.length];
}
