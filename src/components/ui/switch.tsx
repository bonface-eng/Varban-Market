'use client';

/**
 * @fileOverview Switch. A plain accessible toggle (role="switch") driven only by its
 * `checked` prop, so it always moves when pressed regardless of UI-library attribute names.
 */

import * as React from "react"
import { cn } from "@/app/lib/utils"

interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ className, checked, defaultChecked = false, onCheckedChange, disabled, onClick, ...props }, ref) => {
    const [inner, setInner] = React.useState(defaultChecked);
    const isControlled = checked !== undefined;
    const on = isControlled ? checked : inner;

    return (
      <button
        ref={ref}
        type="button"
        role="switch"
        aria-checked={on}
        disabled={disabled}
        onClick={(e) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          if (!isControlled) setInner(!on);
          onCheckedChange?.(!on);
        }}
        className={cn(
          "inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F36B0B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          on ? "bg-[#F36B0B]" : "bg-[#E7E3E0]",
          className
        )}
        {...props}
      >
        <span
          className={cn(
            "pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg transition-transform duration-200",
            on ? "translate-x-5" : "translate-x-0"
          )}
        />
      </button>
    )
  }
)
Switch.displayName = "Switch"

export { Switch }
