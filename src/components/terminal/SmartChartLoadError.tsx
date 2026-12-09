'use client';

import { Activity } from "lucide-react";
import { cn } from "@/app/lib/utils";

type Props = {
  theme: "light" | "dark";
  message?: string;
  onRetry: () => void;
};

export default function SmartChartLoadError({ theme, message, onRetry }: Props) {
  const dark = theme === "dark";
  return (
    <div
      role="alert"
      className={cn(
        "flex h-full min-h-[220px] w-full flex-col items-center justify-center gap-3 px-5 text-center",
        dark ? "bg-[#101820] text-[#F0F8F2]" : "bg-white text-[#172B45]"
      )}
    >
      <Activity className={cn("h-6 w-6", dark ? "text-[#F0B45A]" : "text-[#B54708]")} />
      <p className="text-xs font-semibold">Deriv SmartCharts could not load</p>
      <p className={cn("max-w-sm text-[10px]", dark ? "text-[#B8C4D0]" : "text-[#788596]")}>
        The chart module failed to initialize. Retry the live chart. The legacy chart remains disabled and will not be shown as a substitute.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className={cn(
          "min-h-11 border px-4 py-2 text-[10px] font-semibold transition-colors",
          dark
            ? "border-[#526477] bg-[#172431] text-[#F0F8F2] hover:bg-[#223447]"
            : "border-[#DDE8DF] bg-white text-[#263445] hover:bg-[#F7FBF7]"
        )}
      >
        Retry SmartCharts
      </button>
      {process.env.NODE_ENV !== "production" && message && (
        <p className={cn("max-w-sm break-words text-[9px]", dark ? "text-[#98A8B8]" : "text-[#788596]")}>{message}</p>
      )}
    </div>
  );
}
