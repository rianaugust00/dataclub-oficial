import * as React from "react";
import { cn } from "@/lib/utils";

export interface LabelProps
  extends React.LabelHTMLAttributes<HTMLLabelElement> {
  /** Required asterisk — adiciona marcador de campo obrigatório. */
  required?: boolean;
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, children, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn(
          "block text-[13px] font-semibold uppercase tracking-[0.125em] text-gray-mid mb-2",
          className,
        )}
        {...props}
      >
        {children}
        {required && <span className="text-cryo-cyan" aria-hidden> *</span>}
      </label>
    );
  },
);
Label.displayName = "Label";
