import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Hover: borda mais forte. Default true. */
  interactive?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, interactive = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-[14px] border border-line bg-card p-6 transition-colors duration-200",
          interactive && "hover:border-line-strong",
          className,
        )}
        {...props}
      />
    );
  },
);
Card.displayName = "Card";
