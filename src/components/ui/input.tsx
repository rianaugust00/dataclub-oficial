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
          "w-full rounded-md border bg-black/20 px-4 py-3 text-base text-base font-normal outline-none transition-colors duration-200",
          "border-white/10 placeholder:text-gray-mid",
          "focus:border-cryo-cyan focus:shadow-[0_0_0_3px_rgba(0,212,255,0.15)]",
          invalid && "border-negative focus:border-negative focus:shadow-[0_0_0_3px_rgba(255,107,107,0.15)]",
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";
