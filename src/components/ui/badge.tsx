import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "accent" | "positive" | "negative" | "amber";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const tones: Record<BadgeTone, string> = {
  neutral: "bg-white/4 text-gray-light border-white/8",
  accent: "bg-cryo-cyan/8 text-cryo-cyan border-cryo-cyan/25",
  positive: "bg-positive/8 text-positive border-positive/25",
  negative: "bg-negative/8 text-negative border-negative/25",
  amber: "bg-warm-amber/10 text-warm-amber border-warm-amber/30",
};

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-normal",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
