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
    <div className="fixed inset-0 z-[700] flex items-center justify-center bg-[#0A0A0A]/60 p-4 backdrop-blur-sm">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
        aria-describedby="admin-confirm-description"
        className="w-full max-w-md border border-[#D9DEE7] bg-white shadow-2xl"
      >
        <div className="border-b border-[#E4E4E4] px-5 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#667085]">Administrator confirmation</p>
          <h2 id="admin-confirm-title" className="mt-2 text-base font-semibold tracking-tight text-[#101828]">{title}</h2>
        </div>
        <div className="px-5 py-5">
          <p id="admin-confirm-description" className="whitespace-pre-line text-sm leading-6 text-[#475467]">{message}</p>
          {children && <div className="mt-4 space-y-3">{children}</div>}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[#E4E4E4] bg-[#F8F9FB] px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-10 border border-[#D0D5DD] bg-white px-4 text-sm font-medium text-[#344054] transition hover:bg-[#F2F4F7] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => { void onConfirm(); }}
            disabled={busy || confirmDisabled}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-2 px-4 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60",
              tone === "danger" ? "bg-[#B42318] hover:bg-[#912018]" : "bg-[#101828] hover:bg-[#344054]"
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
