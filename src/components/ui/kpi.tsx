import * as React from "react";
import { cn } from "@/lib/utils";

export interface KpiProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: React.ReactNode;
  /** Linha secundária: delta, unidade ou meta. */
  hint?: React.ReactNode;
  tone?: "neutral" | "positive" | "negative";
}

const hintTones = {
  neutral: "text-ink-2",
  positive: "text-ok",
  negative: "text-pen",
};

export function Kpi({
  label,
  value,
  hint,
  tone = "neutral",
  className,
  ...props
}: KpiProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)} {...props}>
      <span className="text-sm font-bold text-ink-2">
        {label}
      </span>
      <span className="font-headline text-4xl font-bold text-ink tabular-nums leading-none">
        {value}
      </span>
      {hint && (
        <span className={cn("text-xs font-semibold", hintTones[tone])}>
          {hint}
        </span>
      )}
    </div>
  );
}
