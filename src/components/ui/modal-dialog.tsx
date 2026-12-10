'use client';

import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/app/lib/utils';
import { acquirePageScrollLock } from '@/app/lib/page-scroll-lock';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  disableDismiss?: boolean;
}

export default function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  eyebrow,
  children,
  maxWidthClass = 'max-w-2xl',
  disableDismiss = false,
}: ModalDialogProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const releasePageScroll = acquirePageScrollLock();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disableDismiss) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      releasePageScroll();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, disableDismiss]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[550] flex items-center justify-center bg-[#191719]/45 p-3 backdrop-blur-sm animate-in fade-in duration-150 sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !disableDismiss) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'flex max-h-[min(90dvh,780px)] w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#E7E3E0] bg-white shadow-2xl animate-in zoom-in-95 duration-150 dark:border-[#1E3044] dark:bg-[#101B28] sm:w-full',
          maxWidthClass
        )}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E7E3E0] px-5 py-4 dark:border-[#1E3044] sm:px-6">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#777477] dark:text-[#8FA3B8]">
                {eyebrow}
              </p>
            )}
            <h2
              id={titleId}
              className="mt-0.5 truncate text-base font-bold tracking-tight text-[#191719] dark:text-[#EDF4F0] sm:text-lg"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-[#777477] dark:text-[#8FA3B8]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disableDismiss}
            aria-label={`Close ${title}`}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E7E3E0] bg-[#F7FBF8] text-[#191719] transition hover:bg-[#F8F4EF] hover:text-[#D95800] disabled:opacity-40 dark:border-[#1E3044] dark:bg-[#152334] dark:text-[#CBD5E1]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 dark:text-[#EDF4F0] sm:px-6">
          {children}
        </div>
      </section>
    </div>
  );
}
