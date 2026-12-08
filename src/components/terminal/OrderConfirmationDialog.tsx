'use client';

import React from 'react';
import { AlertTriangle, ArrowRight, ArrowUpRight, ArrowDownRight, X, ShieldCheck, Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/app/lib/utils';

export interface OrderConfirmationDetail {
  label: string;
  value: React.ReactNode;
}

interface OrderConfirmationDialogProps {
  open: boolean;
  side: 'BUY' | 'SELL' | string;
  instrument: string;
  amount: string;
  orderType: string;
  details?: OrderConfirmationDetail[];
  isProcessing?: boolean;
  variant?: 'standard' | 'derived';
  presentation?: 'dialog' | 'sidebar';
  onConfirm: () => void;
  onCancel: () => void;
}

export default function OrderConfirmationDialog({
  open,
  side,
  instrument,
  amount,
  orderType,
  details = [],
  isProcessing = false,
  variant = 'standard',
  presentation = 'dialog',
  onConfirm,
  onCancel,
}: OrderConfirmationDialogProps) {
  const isDerived = variant === 'derived';
  const isBuy = ['BUY', 'RISE', 'CALL', 'RISE_FALL', 'EVEN', 'MATCHES', 'OVER', 'RESET_CALL'].includes(side);
  const accentColor = isBuy ? '#16835B' : '#C43D3D';
  const DirectionIcon = isBuy ? ArrowUpRight : ArrowDownRight;

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen && !isProcessing) onCancel();
  };

  if (presentation === 'sidebar') {
    return open ? (
      <section role="dialog" aria-modal="false" aria-labelledby="sidebar-order-confirmation-title" className="absolute inset-0 z-30 flex min-h-0 flex-col overflow-y-auto bg-white text-[#101828]">
        <div className="border-b border-[#EAECF0] px-4 py-4">
          <div className="mb-4 flex items-center">
            <img src="/assets/logo2.png" alt="Varban Markets app" className="h-9 w-9 object-contain" />
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center text-[#101828]"><DirectionIcon className="h-5 w-5" style={{color:accentColor}}/></span>
            <div className="min-w-0 flex-1"><h2 id="sidebar-order-confirmation-title" className="text-sm font-bold">{isDerived ? 'Review contract' : 'Confirm order'}</h2><p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#667085]">{isDerived ? 'Derived markets' : 'Standard markets'} · Authorization</p></div>
            {!isProcessing && <button type="button" onClick={onCancel} aria-label="Close confirmation" className="flex h-9 w-9 items-center justify-center text-[#667085] hover:bg-[#F2F4F7]"><X className="h-4 w-4"/></button>}
          </div>
        </div>
        <div className="flex-1 space-y-4 p-4">
          <section className="border border-[#EAECF0] bg-[#F9FAFB] p-3">
            <div className="mb-3 flex items-center justify-between gap-2"><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#667085]">Order summary</span><span className={cn('border px-2 py-1 text-[9px] font-bold uppercase',isBuy?'border-[#ABEFC6] bg-[#ECFDF3] text-[#027A48]':'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]')}>{side.replace(/_/g,' ')}</span></div>
            <div className="flex items-end justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-bold">{instrument}</p><p className="mt-1 text-[9px] uppercase tracking-wider text-[#667085]">{orderType}</p></div><p className="shrink-0 font-mono text-lg font-bold">{amount}</p></div>
          </section>
          {details.length>0 && <section><p className="mb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[#667085]">Execution details</p>{details.map((detail,index)=><div key={detail.label+index} className="flex justify-between gap-3 border-b border-[#EAECF0] py-2.5 text-[10px]"><span className="text-[#667085]">{detail.label}</span><span className="text-right font-mono font-semibold">{detail.value}</span></div>)}</section>}
          <div className="flex items-start gap-2 border border-[#FDE68A] bg-[#FFFBEB] p-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"/><p className="text-[10px] leading-5 text-[#92400E]">{isDerived?'Review the contract, stake, duration and quoted payout. Live orders remain subject to server-side validation.':'Review the instrument, direction, amount and risk settings. Final execution uses a fresh quote and your authorized slippage limit.'}</p></div>
        </div>
        <div className="sticky bottom-0 border-t border-[#EAECF0] bg-[#F9FAFB] p-3">
          <div className="mb-3 flex items-center justify-center gap-2 text-[9px] font-semibold uppercase tracking-wider text-[#667085]"><ShieldCheck className="h-3.5 w-3.5 text-[#16835B]"/>Server-side risk controls apply</div>
          <div className="grid grid-cols-2 gap-2"><button type="button" onClick={onCancel} disabled={isProcessing} className="min-h-11 border border-[#D0D5DD] bg-white px-2 text-[10px] font-bold uppercase tracking-wider text-[#344054] disabled:opacity-50">Cancel</button><button type="button" onClick={onConfirm} disabled={isProcessing} className={cn('flex min-h-11 items-center justify-center gap-2 px-2 text-[10px] font-bold uppercase tracking-wider text-white disabled:opacity-50',isBuy?'bg-[#16835B]':'bg-[#C43D3D]')}>{isProcessing?<><Loader2 className="h-4 w-4 animate-spin"/>Processing</>:<>{isDerived?'Confirm contract':'Place order'}<ArrowRight className="h-3.5 w-3.5"/></>}</button></div>
        </div>
      </section>
    ) : null;
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent
        className={cn(
          'fixed left-1/2 top-1/2 flex max-h-[min(88dvh,760px)] w-[calc(100vw-1.25rem)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 flex-col gap-0 overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white p-0 text-[#101828] shadow-[0_24px_80px_rgba(16,24,40,0.24)] animate-in fade-in zoom-in-95 duration-200 max-sm:left-1/2 max-sm:top-1/2 max-sm:bottom-auto max-sm:max-h-[min(88dvh,760px)] max-sm:w-[calc(100vw-2rem)] max-sm:max-w-[480px] max-sm:-translate-x-1/2 max-sm:-translate-y-1/2 max-sm:rounded-2xl max-sm:border max-sm:pb-0 max-sm:animate-in max-sm:zoom-in-95'
        )}
      >
        <div className="border-b border-[#EAECF0] bg-white px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center">
              <img src="/assets/logo2.png" alt="Varban Markets app" className="h-9 w-9 object-contain" />
            </div>
            {!isProcessing && (
              <button
                type="button"
                onClick={onCancel}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#667085] transition hover:bg-[#F2F4F7] hover:text-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0055FF]"
                aria-label="Close confirmation"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center text-[#101828]">
              <DirectionIcon className="h-5 w-5" style={{ color: accentColor }} />
            </div>
            <AlertDialogHeader className="space-y-1 text-left">
              <AlertDialogTitle className="text-[17px] font-bold tracking-tight text-[#101828]">
                {isDerived ? 'Review contract' : 'Confirm order'}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#667085]">
                {isDerived ? 'Derived markets · Order authorization' : 'Standard markets · Order authorization'}
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <section className="border border-[#EAECF0] bg-[#F9FAFB] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#667085]">Order summary</span>
              <span
                className={cn(
                  'border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em]',
                  isBuy ? 'border-[#ABEFC6] bg-[#ECFDF3] text-[#027A48]' : 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                )}
              >
                {side.replace(/_/g, ' ')}
              </span>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate text-[17px] font-bold tracking-tight text-[#101828]">{instrument}</p>
                <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#667085]">{orderType}</p>
              </div>
              <p className="shrink-0 text-right font-mono text-[21px] font-bold tracking-tight text-[#101828]">{amount}</p>
            </div>
          </section>

          {details.length > 0 && (
            <section aria-label="Order details" className="space-y-0">
              <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#667085]">Execution details</p>
              <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                {details.map((detail, index) => (
                  <div key={`${detail.label}-${index}`} className="flex min-w-0 items-center justify-between gap-3 border-b border-[#F2F4F7] py-3">
                    <span className="text-[10px] font-medium text-[#667085]">{detail.label}</span>
                    <span className="min-w-0 text-right font-mono text-[11px] font-semibold text-[#101828]">{detail.value}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="flex items-start gap-3 border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            <p className="text-[10px] leading-[1.6] text-[#92400E]">
              {isDerived
                ? 'Review the selected contract, stake, duration and quoted payout. Live orders remain subject to server-side validation and the applicable contract rules.'
                : 'Review the instrument, direction, amount and risk settings. The final fill is subject to a fresh executable quote and your authorized slippage limit.'}
            </p>
          </div>
        </div>

        <div className="border-t border-[#EAECF0] bg-[#F9FAFB] px-5 py-4 sm:px-6">
          <div className="mb-4 flex items-center justify-center gap-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#667085]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#16835B]" />
            <span>Server-side risk controls apply</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={isProcessing}
              className="min-h-11 border border-[#D0D5DD] bg-white px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[#344054] transition hover:bg-[#F2F4F7] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isProcessing}
              className={cn(
                'flex min-h-11 items-center justify-center gap-2 px-4 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition disabled:cursor-not-allowed disabled:opacity-50',
                isBuy ? 'bg-[#16835B] hover:bg-[#147A54]' : 'bg-[#C43D3D] hover:bg-[#A13232]'
              )}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Validating order</span>
                </>
              ) : (
                <>
                  <span>{isDerived ? 'Confirm contract' : 'Place order'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
