export const ACHIEVEMENTS = [
  { code: "first_habit", title: "First Habit Completed", desc: "Complete your very first habit.", icon: "Sparkles" },
  { code: "streak_7", title: "7-Day Streak", desc: "Hit your daily goal 7 days in a row.", icon: "Flame" },
  { code: "streak_30", title: "30-Day Streak", desc: "Keep the streak alive for 30 days.", icon: "Medal" },
  { code: "habits_100", title: "100 Habits Completed", desc: "Check off 100 habits in total.", icon: "CheckCheck" },
  { code: "first_level_up", title: "First Level Up", desc: "Reach level 2.", icon: "TrendingUp" },
  { code: "elite_rank", title: "Reached Elite Rank", desc: "Earn 3,000 XP to become Elite.", icon: "Shield" },
] as const;
export const achievementTitle = (code: string) => ACHIEVEMENTS.find((a) => a.code === code)?.title ?? code;
