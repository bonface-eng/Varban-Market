'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronDown, Loader2 } from 'lucide-react';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';

interface AccountModeSelectorProps {
  mode: 'REAL' | 'DEMO';
  currency: string;
  balance: number;
  realBalance: number;
  demoBalance: number;
  loading?: boolean;
  error?: string | Error | null;
  shortAccountId?: string;
  onSelectMode: (mode: 'REAL' | 'DEMO') => void;
  className?: string;
}

export default function AccountModeSelector({
  mode,
  currency,
  balance,
  realBalance,
  demoBalance,
  loading = false,
  error = null,
  shortAccountId,
  onSelectMode,
  className,
}: AccountModeSelectorProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { formatNumber, t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const code = (currency || 'USD').toUpperCase();
  const errorMessage = error instanceof Error ? error.message : typeof error === 'string' && error ? error : null;
  const formatAmount = (value: number) =>
    `${code === 'USD' ? '$' : `${code} `}${formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const isReal = mode === 'REAL';

  return (
    <div ref={rootRef} className={cn('relative min-w-0', className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t('workspace.menu.accountContext')}: ${isReal ? 'Real' : 'Demo'}${errorMessage ? `, ${errorMessage}` : loading ? ', syncing balance' : `, ${formatAmount(balance)}`}`}
        className="flex max-w-full min-w-0 items-center gap-2 rounded-xl border border-[#E7E3E0] bg-white px-2.5 py-1.5 text-left transition-colors hover:border-[#B9E2BD] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F36B0B] dark:border-[#1E3044] dark:bg-[#101B28] dark:hover:border-[#F36B0B]/50 dark:hover:bg-[#152334] sm:gap-2.5 sm:px-3"
      >
        <span
          className={cn(
            'inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
            isReal
              ? 'bg-[#F8F4EF] text-[#D95800] dark:bg-[#132C1B] dark:text-[#FF9A55]'
              : 'bg-[#F8F4EF] text-[#191719] dark:bg-[#182638] dark:text-[#CBD5E1]'
          )}
        >
          {isReal ? 'Real' : 'Demo'}
        </span>

        <span className="min-w-0 flex-1">
          <span className="hidden truncate text-[10px] font-medium leading-tight text-[#777477] dark:text-[#8FA3B8] sm:block">
            {code}
            {shortAccountId ? ` · ${shortAccountId}` : ''}
          </span>
          {loading ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#777477] dark:text-[#8FA3B8]">
              <Loader2 className="h-3 w-3 animate-spin text-[#F36B0B]" />
              <span>Syncing</span>
            </span>
          ) : errorMessage ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Unavailable</span>
            </span>
          ) : (
            <span className="block truncate text-[13px] font-bold leading-tight text-[#191719] tabular-nums dark:text-[#EDF4F0]">
              {formatAmount(balance)}
            </span>
          )}
        </span>

        <ChevronDown
          aria-hidden="true"
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-[#777477] transition-transform duration-150 dark:text-[#8FA3B8]',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select trading account"
          className="absolute left-0 top-full z-[650] mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border border-[#E7E3E0] bg-white p-1.5 shadow-lg animate-in fade-in slide-in-from-top-1 duration-150 dark:border-[#1E3044] dark:bg-[#101B28]"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#777477] dark:text-[#8FA3B8]">
            Switch Account
          </div>

          {(['REAL', 'DEMO'] as const).map((optionMode) => {
            const active = mode === optionMode;
            const value = optionMode === 'REAL' ? realBalance : demoBalance;
            const title = optionMode === 'REAL' ? 'Real Account' : 'Demo Account';
            return (
              <button
                key={optionMode}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onSelectMode(optionMode);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                  active
                    ? 'bg-[#F8F4EF] text-[#191719] dark:bg-[#132C1B] dark:text-[#EDF4F0]'
                    : 'text-[#191719] hover:bg-[#F7FBF8] dark:text-[#CBD5E1] dark:hover:bg-[#152334]'
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide',
                        optionMode === 'REAL'
                          ? 'bg-[#F36B0B] text-white'
                          : 'bg-[#191719] text-white dark:bg-[#23364D]'
                      )}
                    >
                      {optionMode === 'REAL' ? 'Real' : 'Demo'}
                    </span>
                    <span className="truncate text-xs font-semibold">{title}</span>
                  </div>
                  <p className="mt-1 font-mono text-xs font-bold tabular-nums text-[#191719] dark:text-[#EDF4F0]">
                    {errorMessage ? 'Balance unavailable' : loading ? 'Syncing…' : formatAmount(value)}
                  </p>
                </div>
                {active && <Check className="h-4 w-4 shrink-0 text-[#F36B0B]" />}
              </button>
            );
          })}

          {errorMessage && (
            <p className="mt-1 rounded-lg bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-medium text-[#DC2626] dark:bg-[#2A1418]">
              {errorMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
