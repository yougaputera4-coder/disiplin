"use client";
import { useEffect, useState } from "react";
import { Quote } from "lucide-react";
import { quoteForDate } from "@/lib/quotes";

export function DailyQuote() {
  const [q, setQ] = useState("");
  useEffect(() => { setQ(quoteForDate(new Date())); }, []);
  return (
    <div className="card flex items-start gap-3 p-4">
      <Quote className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
      {q ? <p className="text-sm">{q}</p> : <div className="h-4 w-2/3 animate-pulse rounded bg-fg/10" />}
    </div>
  );
}
