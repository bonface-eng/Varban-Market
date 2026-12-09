'use client';

import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/app/lib/utils";

export interface AdminConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  busy?: boolean;
  confirmDisabled?: boolean;
  children?: React.ReactNode;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export default function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  busy = false,
  confirmDisabled = false,
  children,
  onConfirm,
  onCancel,
}: AdminConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[700] flex items-center justify-center bg-[#172B45]/50 p-4 backdrop-blur-sm">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
        aria-describedby="admin-confirm-description"
        className="w-full max-w-md rounded-2xl border border-[#DDE8DF] bg-white overflow-hidden"
      >
        <div className="border-b border-[#DDE8DF] px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#788596]">Administrator confirmation</p>
          <h2 id="admin-confirm-title" className="mt-1.5 text-base font-semibold tracking-tight text-[#172B45]">{title}</h2>
        </div>
        <div className="px-5 py-5">
          <p id="admin-confirm-description" className="whitespace-pre-line text-sm leading-6 text-[#263445]">{message}</p>
          {children && <div className="mt-4 space-y-3">{children}</div>}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[#DDE8DF] bg-[#F7FBF8] px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-10 rounded-lg border border-[#DDE8DF] bg-white px-4 text-sm font-medium text-[#263445] transition hover:bg-[#F0F8F2] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => { void onConfirm(); }}
            disabled={busy || confirmDisabled}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60",
              tone === "danger" ? "bg-[#DC2626] hover:bg-[#B91C1C]" : "bg-[#35B83A] hover:bg-[#2CA331]"
            )}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Processing…" : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
