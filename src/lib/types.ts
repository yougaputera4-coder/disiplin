export type Habit = {
  id: string;
  name: string;
  icon: string;
  frequency: "daily" | "weekly";
  weekly_target: number | null;
  difficulty: "easy" | "medium" | "hard";
  xp_reward: number;
  sort_order: number;
};
export const HABIT_COLS = "id,name,icon,frequency,weekly_target,difficulty,xp_reward,sort_order";
export const DIFF_XP = { easy: 10, medium: 20, hard: 30 } as const;
