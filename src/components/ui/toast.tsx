'use client';

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { X, CheckCircle2, AlertCircle, Info, ArrowUpRight, ArrowDownRight, Clock3 } from 'lucide-react';
import { cn } from '@/app/lib/utils';

interface Toast {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'destructive' | 'info';
  trade?: {
    direction: 'up' | 'down';
    label: string;
    symbol: string;
    state?: string;
    price?: string;
    priceLabel?: string;
    stake?: string;
    orderType?: string;
    reference?: string;
  };
}

interface ToastContextType {
  toast: (toast: Omit<Toast, 'id'>) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback(({ title, description, variant = 'default', trade }: Omit<Toast, 'id'>) => {
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((previous) => [...previous, { id, title, description, variant, trade }].slice(-3));
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((item) => item.id !== id));
    }, trade ? 7_000 : 5_500);
  }, []);

  const removeToast = (id: string) => {
    setToasts((previous) => previous.filter((item) => item.id !== id));
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        className="pointer-events-none fixed left-1/2 top-0 z-[1000] flex w-[calc(100%-1.25rem)] max-w-[440px] -translate-x-1/2 flex-col gap-2 px-1 pt-[calc(env(safe-area-inset-top)+0.65rem)] sm:pt-4"
        aria-live="polite"
        aria-relevant="additions text"
        aria-atomic="false"
      >
        {toasts.map((item) => {
          const isTrade = Boolean(item.trade);
          const isPending = item.trade?.state?.toLowerCase() === 'processing';
          const isFailed = item.variant === 'destructive';
          const TradeArrow = item.trade?.direction === 'down' ? ArrowDownRight : ArrowUpRight;
          const tradeTone = item.trade?.direction === 'down'
            ? { text: 'text-[#C43D3D]', bg: 'bg-[#FEF3F2]', border: 'border-[#FECDCA]' }
            : { text: 'text-[#16835B]', bg: 'bg-[#ECFDF3]', border: 'border-[#ABEFC6]' };
          const StatusIcon = item.variant === 'success'
            ? CheckCircle2
            : item.variant === 'destructive'
              ? AlertCircle
              : Info;
          const tone = item.variant === 'success'
            ? 'text-[#16835B] bg-[#16835B]'
            : item.variant === 'destructive'
              ? 'text-[#C43D3D] bg-[#C43D3D]'
              : 'text-[#344054] bg-[#344054]';

          return isTrade ? (
            <section
              key={item.id}
              role="status"
              aria-label={`${item.trade?.label} ${item.trade?.symbol} order ${item.trade?.state || 'Opened'}`}
              className="pointer-events-auto mx-auto w-full max-w-[410px] overflow-hidden rounded-[18px] border border-[#DDE3E9] bg-white text-[#101828] shadow-[0_18px_52px_rgba(16,24,40,0.18)] animate-in fade-in slide-in-from-top-3 zoom-in-95 duration-300"
            >
              <div className="flex min-h-12 items-center justify-between gap-3 border-b border-[#EAECF0] bg-white px-4 py-2.5">
                <img src="/assets/logo2.png" alt="Varban Markets" className="h-7 w-auto max-w-[168px] object-contain" />
                <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-[#667085]">Trade confirmation</span>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border', tradeTone.bg, tradeTone.border)}>
                      <TradeArrow className={cn('h-6 w-6', tradeTone.text)} strokeWidth={2.5} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className={cn('text-[9px] font-bold uppercase tracking-[0.16em]', tradeTone.text)}>{item.trade?.label} order</p>
                      <h4 className="mt-0.5 truncate text-[17px] font-bold leading-5 tracking-tight text-[#172B43]">{item.trade?.symbol}</h4>
                    </div>
                  </div>
                  <span className={cn(
                    'shrink-0 border px-2 py-1 text-[8px] font-bold uppercase tracking-[0.1em]',
                    isPending
                      ? 'border-[#F4D28B] bg-[#FFFAEB] text-[#9A6700]'
                      : isFailed
                        ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                        : 'border-[#ABEFC6] bg-[#ECFDF3] text-[#027A48]'
                  )}>{item.trade?.state || 'Opened'}</span>
                </div>

                {item.trade?.price && (
                  <div className="mt-4 border-y border-[#EAECF0] py-3">
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-[#98A2B3]">{item.trade.priceLabel || 'Price'}</p>
                    <p className="mt-1 font-mono text-[23px] font-bold leading-7 tracking-tight text-[#172B43]">{item.trade.price}</p>
                  </div>
                )}

                {(item.trade?.stake || item.trade?.orderType || item.trade?.reference) && (
                  <div className={cn('mt-3 grid gap-3', item.trade?.reference ? 'grid-cols-3' : 'grid-cols-2')}>
                    {item.trade?.stake && <div className="min-w-0"><p className="text-[8px] text-[#98A2B3]">Stake</p><p className="mt-0.5 truncate text-[10px] font-bold text-[#344054]">{item.trade.stake}</p></div>}
                    {item.trade?.orderType && <div className="min-w-0"><p className="text-[8px] text-[#98A2B3]">Order type</p><p className="mt-0.5 truncate text-[10px] font-bold text-[#344054]">{item.trade.orderType}</p></div>}
                    {item.trade?.reference && <div className="min-w-0"><p className="text-[8px] text-[#98A2B3]">Reference</p><p className="mt-0.5 truncate text-[10px] font-bold text-[#344054]">{item.trade.reference}</p></div>}
                  </div>
                )}

                {item.description && <p className="mt-3 text-[10px] leading-[1.55] text-[#667085]">{item.description}</p>}
                <div className="mt-3 flex items-center justify-between border-t border-[#EAECF0] pt-3">
                  <div className="flex items-center gap-1.5">
                    {isPending ? <Clock3 className="h-3.5 w-3.5 text-[#B7791F]" /> : <CheckCircle2 className={cn('h-3.5 w-3.5', isFailed ? 'text-[#B42318]' : 'text-[#16835B]')} />}
                    <span className={cn('text-[9px] font-semibold', isPending ? 'text-[#9A6700]' : isFailed ? 'text-[#B42318]' : 'text-[#16835B]')}>
                      {isPending ? 'Awaiting execution confirmation' : isFailed ? 'Execution requires attention' : 'Execution confirmed'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeToast(item.id)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#98A2B3] transition hover:bg-[#F2F4F7] hover:text-[#344054] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0055FF]"
                    aria-label="Dismiss trade confirmation"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className={cn('h-[3px] w-full', isPending ? 'bg-[#D69E2E]' : isFailed ? 'bg-[#C43D3D]' : item.trade?.direction === 'down' ? 'bg-[#C43D3D]' : 'bg-[#16835B]')} />
            </section>
          ) : (
            <section
              key={item.id}
              role={item.variant === 'destructive' ? 'alert' : 'status'}
              className="pointer-events-auto overflow-hidden rounded-[18px] border border-[#E4E7EC] bg-white shadow-[0_16px_48px_rgba(16,24,40,0.18)] animate-in fade-in slide-in-from-top-3 duration-300"
            >
              <div className="flex h-8 items-center justify-between bg-[#101828] px-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-5 w-5 items-center justify-center border border-white/25 text-[10px] font-black tracking-tight text-white">V</span>
                  <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-white">Varban Markets</span>
                </div>
                <span className="text-[8px] font-semibold uppercase tracking-[0.18em] text-white/60">Notification</span>
              </div>
              <div className="flex items-start gap-3 px-4 py-3.5">
                <div className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-opacity-10', tone.split(' ')[0], tone.split(' ')[1])}>
                  <StatusIcon className={cn('h-4 w-4', tone.split(' ')[0])} aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="text-[12px] font-bold leading-5 text-[#101828]">{item.title}</h4>
                  {item.description && <p className="text-[11px] leading-[1.55] text-[#667085]">{item.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(item.id)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#98A2B3] transition hover:bg-[#F2F4F7] hover:text-[#344054] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0055FF]"
                  aria-label="Dismiss notification"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className={cn('h-[2px] w-full opacity-70', tone.split(' ')[1])} />
            </section>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}

export function Toaster() {
  return null;
}
