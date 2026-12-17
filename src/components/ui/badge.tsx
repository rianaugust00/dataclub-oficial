import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "accent" | "positive" | "negative" | "amber";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const tones: Record<BadgeTone, string> = {
  neutral: "bg-surface text-ink-2 border-line",
  accent: "bg-brand-soft text-brand border-brand/25",
  positive: "bg-ok-soft text-ok border-ok/30",
  negative: "bg-pen-soft text-pen border-pen/30",
  amber: "bg-warn-soft text-warn border-warn/30",
};

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
