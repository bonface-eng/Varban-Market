import React from "react";

interface DerivedMarketsIconProps {
  size?: number;
  className?: string;
}

/**
 * Varban Derived Markets mark: two synchronized synthetic wave layers.
 * Uses currentColor so it inherits active/inactive navigation colours.
 */
export default function DerivedMarketsIcon({ size = 20, className }: DerivedMarketsIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M2.75 7.25H6.1L8.15 11.1L11.65 4.75L14.15 9.2H21.25"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.75 16.75H6.1L8.15 12.9L11.65 19.25L14.15 14.8H21.25"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="21.25" cy="7.25" r="1.1" fill="currentColor" />
      <circle cx="21.25" cy="16.75" r="1.1" fill="currentColor" />
    </svg>
  );
}
