"use client";

import * as React from "react";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/app/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Option = { value: string; label: React.ReactNode; disabled: boolean };

function flattenOptions(children: React.ReactNode): Option[] {
  return React.Children.toArray(children).flatMap((child, index) => {
    if (!React.isValidElement(child)) return [];
    if (child.type === React.Fragment) {
      return flattenOptions((child.props as { children?: React.ReactNode }).children);
    }
    const props = child.props as { value?: string | number; disabled?: boolean; children?: React.ReactNode };
    const label = props.children;
    const text = React.Children.toArray(label).map(part => typeof part === "string" || typeof part === "number" ? String(part) : "").join("").trim();
    return [{
      value: props.value === undefined ? text || String(index) : String(props.value),
      label,
      disabled: Boolean(props.disabled),
    }];
  });
}

export interface AppSelectProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value" | "defaultValue" | "onChange"> {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
  placeholder?: string;
  required?: boolean;
  menuAlign?: "start" | "center" | "end";
  menuSide?: "top" | "bottom" | "left" | "right";
}

export default function AppSelect({
  value,
  defaultValue,
  onChange,
  children,
  placeholder = "Select an option",
  className,
  disabled,
  id,
  name,
  required,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  menuAlign = "start",
  menuSide = "bottom",
  ...buttonProps
}: AppSelectProps) {
  const options = React.useMemo(() => flattenOptions(children), [children]);
  const [internalValue, setInternalValue] = React.useState(String(value ?? defaultValue ?? ""));
  const selectedValue = String(value ?? internalValue);
  const selected = options.find(option => option.value === selectedValue);
  const label = selected?.label ?? placeholder;

  React.useEffect(() => {
    if (value !== undefined) setInternalValue(String(value));
  }, [value]);

  const choose = (nextValue: string) => {
    setInternalValue(nextValue);
    if (onChange) {
      const target = { value: nextValue, name: name ?? "" };
      onChange({ target, currentTarget: target } as React.ChangeEvent<HTMLSelectElement>);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          id={id}
          name={name}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-haspopup="menu"
          aria-required={required}
          className={cn(
            "inline-flex min-h-10 w-full items-center justify-between gap-3 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-[#0055FF]/25 disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          {...buttonProps}
        >
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={menuAlign}
        side={menuSide}
        className="max-h-72 min-w-[var(--anchor-width)] max-w-[min(90vw,26rem)] overflow-y-auto border-[#DCE2EA] p-1.5"
      >
        {options.map((option, index) => (
          <DropdownMenuItem
            key={option.value + ":" + index}
            disabled={option.disabled}
            onClick={() => choose(option.value)}
            className="flex min-h-10 items-center justify-between gap-3 px-3 py-2 text-left text-xs font-medium normal-case tracking-normal text-[#344054] focus:bg-[#EEF4FF] focus:text-[#1647A6]"
          >
            <span className="min-w-0 flex-1">{option.label}</span>
            {option.value === selectedValue && <Check className="h-3.5 w-3.5 shrink-0 text-[#0755F5]" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
