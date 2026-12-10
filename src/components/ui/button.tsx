import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "outline" | "link";
type ButtonSize = "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const base =
  "inline-flex items-center justify-center gap-2 font-semibold uppercase tracking-[0.125em] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] rounded-lg disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-3";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-br from-cryo-cyan to-signal-blue text-abyssal-navy hover:-translate-y-0.5 hover:shadow-[0_6px_24px_rgba(0,210,255,0.35)]",
  outline:
    "bg-transparent text-base border border-white/15 hover:border-cryo-cyan hover:bg-cryo-cyan/8 hover:text-cryo-cyan",
  link: "bg-transparent text-cryo-cyan p-0 h-auto hover:text-signal-blue",
};

const sizes: Record<ButtonSize, string> = {
  md: "text-[13px] px-4 py-2.5 min-h-11",
  lg: "text-[13px] px-8 py-3.5 min-h-12",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = "primary", size = "md", loading, children, disabled, ...props },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        className={cn(base, variants[variant], sizes[size], className)}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <span
            aria-hidden
            className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";
