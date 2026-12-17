import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          "w-full rounded-[10px] border-0 bg-surface px-4 py-3 text-base text-ink font-normal outline-none ring-1 ring-line transition-shadow duration-200",
          "placeholder:text-ink-2 hover:ring-line-strong",
          "focus:bg-card focus:ring-2 focus:ring-brand",
          invalid && "ring-2 ring-pen focus:ring-pen",
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";
