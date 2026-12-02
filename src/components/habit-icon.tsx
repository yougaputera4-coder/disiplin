import { icons, type LucideProps } from "lucide-react";

const ALIAS: Record<string, string> = { SmartphoneOff: "PhoneOff" };
export const ICON_CHOICES = [
  "Check","AlarmClock","Dumbbell","BookOpen","CalendarCheck","Gamepad2","Briefcase","WineOff","PhoneOff",
  "NotebookPen","Snowflake","Footprints","ListTodo","Heart","Brain","Droplets","Coffee","Moon","Sun",
  "Music","Code","Apple","Bike","Pill","Languages","PenLine","Leaf","Target",
].filter((n) => n in icons);

export function HabitIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = icons[(ALIAS[name] ?? name) as keyof typeof icons] ?? icons.Check;
  return <Icon {...props} />;
}
