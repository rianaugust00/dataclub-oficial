import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Hover: borda ciano + lift (feedback tátil). Default true. */
  interactive?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, interactive = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-md border border-white/6 bg-navy-mid p-6 transition-colors duration-200",
          interactive &&
            "hover:border-cryo-cyan/25 hover:-translate-y-0.5 hover:shadow-[0_0_24px_-4px_rgba(0,212,255,0.2)]",
          className,
        )}
        {...props}
      />
    );
  },
);
Card.displayName = "Card";
