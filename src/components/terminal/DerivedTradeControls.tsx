'use client';

import AppSelect from '@/components/ui/app-select';

/**
 * @fileOverview Institutional Derived Contract Panel.
 * Supports Rise/Fall, Even/Odd, Matches/Differs, Over/Under, and Reset Call/Put.
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useUser } from '@/firebase';
import { authFetch } from '@/app/lib/auth-fetch';
import { Instrument } from '@/app/lib/instruments';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';
import { 
  TrendingUp, TrendingDown, Minus, Plus, AlertCircle, 
  Zap, ShieldCheck, Calculator, Hash 
} from 'lucide-react';
import {
  CONTRACT_TYPES, ContractSide, ContractType, DurationUnit, 
  isOfferable,
} from '@/app/lib/synthetic/derived-contracts';
import OrderConfirmationDialog from './OrderConfirmationDialog';
import type { ReadinessItem } from './TradeReadinessChecklist';
import { useLiveTrading, liveErrorMessage } from '@/app/lib/live-trading';
import { useToast } from '@/components/ui/toast';
import LiveAccessPanel from './LiveAccessPanel';

export interface ExecParams {
  symbol: string;
  type: ContractType;
  side: ContractSide;
  digit: number;
  stake: number;
  duration: number;
  unit: DurationUnit;
  quoteId?: string;
  displayEntryTick?: number;
}

interface Props {
  instrument: Instrument;
  livePrice: number | null;
  balance: number;
  accountMode?: 'REAL' | 'DEMO';
  entryTick?: number;
  onExecute: (params: ExecParams) => Promise<{ ok: boolean; error?: string } | any> | { ok: boolean; error?: string } | any;
  isDark?: boolean;
  confirmationPresentation?: 'dialog' | 'sidebar';
  selectedType?: ContractType;
  onSelectedTypeChange?: (type: ContractType) => void;
  initialSide?: ContractSide;
  showTypeSelector?: boolean;
  onAvailableTypesChange?: (types: { id: ContractType; label: string }[]) => void;
}

const UNITS: { id: DurationUnit; label: string; min: number; max: number }[] = [
  { id: 'ticks', label: 'Ticks', min: 1, max: 10 },
  { id: 'm', label: 'Minutes', min: 1, max: 60 },
];

export default function DerivedTradeControls({ instrument, livePrice, balance, accountMode = 'DEMO', entryTick, onExecute, isDark = false, confirmationPresentation = 'dialog', selectedType, onSelectedTypeChange, initialSide, showTypeSelector = true, onAvailableTypesChange }: Props) {
  const { formatNumber, locale } = useTranslation();
  const { toast } = useToast();
  const { user } = useUser();
  const live = useLiveTrading('derived', accountMode === 'REAL');
  const [serverQuote, setServerQuote] = useState<any>(null);
  const [derivContracts, setDerivContracts] = useState<any[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [internalActiveType, setInternalActiveType] = useState<ContractType>(selectedType || 'RISE_FALL');
  const activeType = selectedType ?? internalActiveType;
  const setActiveType = useCallback((type: ContractType) => { setInternalActiveType(type); onSelectedTypeChange?.(type); }, [onSelectedTypeChange]);
  const [unit, setUnit] = useState<DurationUnit>('ticks');
  const [duration, setDuration] = useState(5);
  const [stake, setStake] = useState(10);
  const [selectedDigit, setSelectedDigit] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [pendingSide, setPendingSide] = useState<ContractSide | null>(initialSide ?? null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    if (accountMode !== "REAL" || !user) {
      setDerivContracts([]);
      setCatalogueLoading(false);
      return;
    }
    setCatalogueLoading(true);
    setDerivContracts([]);
    authFetch(user, "/api/derived/catalogue/contracts?symbol=" + encodeURIComponent(instrument.symbol), { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.provider !== "DERIV" || !Array.isArray(data.contracts)) throw new Error(data.error || "Deriv contract catalogue unavailable.");
        if (active) setDerivContracts(data.contracts);
      })
      .catch(() => { if (active) setDerivContracts([]); })
      .finally(() => { if (active) setCatalogueLoading(false); });
    return () => { active = false; };
  }, [accountMode, user, instrument.symbol]);

  const availableTypes = accountMode === "REAL"
    ? CONTRACT_TYPES.filter(type => derivContracts.some(item => item.type === type.id && item.sides?.length))
    : CONTRACT_TYPES;
  const activeRules = useMemo(() =>
    availableTypes.find(t => t.id === activeType) || availableTypes[0] || CONTRACT_TYPES[0]
  , [activeType, availableTypes]);
  const activeContract = accountMode === "REAL" ? derivContracts.find(item => item.type === activeRules.id) : null;
  const availableTypesKey = availableTypes.map(type => `${type.id}:${type.label}`).join('|');
  const availableTypesForCallback = useMemo(() => availableTypesKey.split('|').filter(Boolean).map(entry => {
    const [id, label] = entry.split(':');
    return { id: id as ContractType, label };
  }), [availableTypesKey]);

  useEffect(() => {
    if (initialSide) setPendingSide(initialSide);
  }, [initialSide]);

  useEffect(() => {
    if (availableTypesForCallback.length > 0) onAvailableTypesChange?.(availableTypesForCallback);
  }, [availableTypesForCallback, onAvailableTypesChange]);
  const availableSides: ContractSide[] = activeContract
    ? activeContract.sides.map((item: any) => item.side as ContractSide)
    : activeRules.sides;
  const quoteSide = pendingSide && availableSides.includes(pendingSide) ? pendingSide : availableSides[0];
  const activeSideDefinition = activeContract?.sides?.find((item: any) => item.side === quoteSide);
  const availableUnits = useMemo(() => {
    if (accountMode !== "REAL") return UNITS;
    const durations = activeSideDefinition?.durations || {};
    return Object.entries(durations).map(([id, range]: [string, any]) => ({
      id: id === "ticks" ? "ticks" as DurationUnit : id as DurationUnit,
      label: id === "ticks" ? "Ticks" : id === "s" ? "Seconds" : id === "m" ? "Minutes" : id === "h" ? "Hours" : "Days",
      min: Number(range.min), max: Number(range.max),
    })).filter(item => item.max >= item.min);
  }, [accountMode, activeSideDefinition]);
  const durationRange = availableUnits.find(item => item.id === unit) || availableUnits[0] || UNITS[0];

  useEffect(() => {
    if (availableTypes.length && !availableTypes.some(item => item.id === activeType)) setActiveType(availableTypes[0].id as ContractType);
  }, [availableTypes, activeType, setActiveType]);
  useEffect(() => {
    if (availableUnits.length && !availableUnits.some(item => item.id === unit)) {
      setUnit(availableUnits[0].id);
      setDuration(availableUnits[0].min);
    } else if (availableUnits.length && (duration < durationRange.min || duration > durationRange.max)) {
      setDuration(Math.min(durationRange.max, Math.max(durationRange.min, duration)));
    }
  }, [availableUnits, unit, duration, durationRange.min, durationRange.max]);

  useEffect(() => {
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    if (!user || !Number.isFinite(stake) || stake <= 0 || (accountMode === "REAL" && (!activeContract || !quoteSide))) {
      setServerQuote(null);
      setQuoteLoading(false);
      return;
    }
    const fetchQuote = async () => {
      if (!active) return;
      setQuoteLoading(true);
      const query = new URLSearchParams({
        symbol: instrument.symbol, side: quoteSide, digit: String(selectedDigit), stake: String(stake),
        type: activeRules.id, duration: String(duration), unit,
      });
      try {
        const endpoint = accountMode === "REAL" ? "/api/derived/live/proposal?" : "/api/derived/quote?";
        const response = await authFetch(user, endpoint + query.toString(), { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Pricing service unavailable.");
        if (active) setServerQuote(data);
      } catch {
        if (active) setServerQuote(null);
      } finally {
        if (active) {
          setQuoteLoading(false);
          if (accountMode === "REAL") refreshTimer = setTimeout(fetchQuote, 3_000);
        }
      }
    };
    void fetchQuote();
    return () => { active = false; if (refreshTimer) clearTimeout(refreshTimer); };
  }, [user, instrument.symbol, quoteSide, selectedDigit, stake, activeRules.id, duration, unit, accountMode, !!activeContract]);

  const quoteIsCurrent = serverQuote?.symbol === instrument.symbol &&
    serverQuote?.side === quoteSide &&
    Number(serverQuote?.digit) === selectedDigit &&
    Number(serverQuote?.stake) === stake &&
    (accountMode !== "REAL" || (serverQuote?.type === activeRules.id &&
      Number(serverQuote?.duration) === duration && serverQuote?.unit === unit &&
      typeof serverQuote?.quoteId === "string" && Number(serverQuote?.expiresAt) > Date.now()));
  const isQuoteLoading = quoteLoading || !quoteIsCurrent;
  const quote = quoteIsCurrent ? serverQuote?.quote : null;
  const multiplier = Number(quote?.grossMultiplier || 0);
  const houseEdgePercent = Number(serverQuote?.market?.houseEdge || 0) * 100;
  const potentialProfit = Number(quote?.netProfit || 0);
  const potentialPayout = Number(quote?.grossPayout || 0);

  const readinessItems = useMemo((): ReadinessItem[] => {
    const items: ReadinessItem[] = [];

    // 1. Engine Feed
    const feedReady = livePrice !== null && Number.isFinite(livePrice) && livePrice > 0 && (accountMode !== 'REAL' || (availableTypes.length > 0 && !catalogueLoading));
    items.push({
      id: 'engine',
      label: accountMode === 'REAL' ? 'Deriv live feed' : 'Synthetic Engine',
      status: feedReady ? 'ready' : 'error',
      message: feedReady ? undefined : accountMode === 'REAL' ? 'Waiting for Deriv market data and contract discovery...' : 'Waiting for synthetic tick relay...'
    });

    // 2. Contract Config
    items.push({
      id: 'config',
      label: 'Contract Rules',
      status: activeType && (accountMode !== 'REAL' || !!activeContract) ? 'ready' : 'missing',
      message: activeType && (accountMode !== 'REAL' || !!activeContract) ? undefined : catalogueLoading ? 'Discovering the Deriv contract catalogue...' : 'This contract is not offered for the selected Deriv symbol.'
    });

    // 3. Digit (if applicable)
    if (activeRules.needsDigit) {
      items.push({
        id: 'digit',
        label: 'Target Digit',
        status: Number.isInteger(selectedDigit) ? 'ready' : 'missing',
        message: 'Select a target digit (0-9).'
      });
    }

    // 4. Stake & Balance
    const minStakeLimit = 1;
    const maxStakeLimit = accountMode === 'REAL' ? 1_000_000 : 5000;
    const stakeFinite = Number.isFinite(stake);
    const stakeRangeOk = stakeFinite && stake >= minStakeLimit && stake <= maxStakeLimit;
    const balanceOk = stakeFinite && stake <= balance;
    items.push({
      id: 'stake',
      label: 'Execution Stake',
      status: stakeRangeOk && balanceOk ? 'ready' : 'error',
      message: !stakeFinite ? 'Enter a valid stake.' :
               !stakeRangeOk ? `Stake must be between ${minStakeLimit} and ${formatNumber(maxStakeLimit)}.` :
               !balanceOk ? (accountMode === 'REAL' ? 'Insufficient account balance.' : 'Insufficient practice balance.') : undefined
    });

    // 5. Account Authority
    if (accountMode === 'REAL') {
      const available = live.status ? live.status.available : !live.error;
      items.push({
        id: 'authority',
        label: 'Live Authorization',
        status: available ? 'ready' : 'error',
        message: available ? undefined : live.status?.availabilityReason ? liveErrorMessage(live.status.availabilityReason) : (live.error || 'Live trading status could not be verified.')
      });
    }

    return items;
  }, [livePrice, activeType, activeRules, selectedDigit, stake, balance, accountMode, live, availableTypes.length, catalogueLoading, activeContract]);

  const problem = readinessItems.find(i => i.status !== 'ready');

  const handleFire = (side: ContractSide) => {
    if (problem) return;
    setMessage(null);
    setPendingSide(side);
    setIsConfirmOpen(true);
  };

  const confirmContract = async () => {
    if (!pendingSide || isProcessing) return;
    setIsProcessing(true);
    setMessage(null);
    try {
      const result = await onExecute({
        symbol: instrument.symbol, type: activeType, side: pendingSide,
        digit: selectedDigit, stake, duration, unit,
        quoteId: accountMode === 'REAL' ? serverQuote?.quoteId : undefined,
        displayEntryTick: entryTick,
      });
      if (result && result.ok === false) {
        setMessage({ kind: 'error', text: result.error || 'Execution node failure.' });
        toast({ variant: 'destructive', title: 'Execution failed', description: result.error || 'Execution node failure.' });
      } else {
        const upwardContract = ['RISE', 'CALL', 'EVEN', 'MATCHES', 'OVER', 'RESET_CALL'].includes(pendingSide);
        toast({
          variant: 'success',
          title: `${pendingSide.replaceAll('_', ' ')} · ${instrument.symbol}`,
          description: `Contract opened · Your ${pendingSide.replaceAll('_', ' ')} contract was registered successfully.`,
          trade: {
            direction: upwardContract ? 'up' : 'down',
            label: pendingSide.replaceAll('_', ' '),
            symbol: instrument.symbol,
            state: 'Opened',
            stake: `${stake.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            orderType: activeRules.label,
          }
        });
        setIsConfirmOpen(false);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Contract could not be saved.';
      setMessage({ kind: 'error', text: msg });
      toast({ variant: 'destructive', title: 'Transmission error', description: msg });
    } finally {
      setIsProcessing(false);
    }
  };

  const isGreen = (side: ContractSide) => ['RISE', 'CALL', 'EVEN', 'MATCHES', 'OVER', 'RESET_CALL'].includes(side);
  const selectedActionSide = pendingSide && availableSides.includes(pendingSide) ? pendingSide : availableSides[0];

  return (
    <div className={cn("relative flex h-full min-h-0 w-full max-w-full min-w-0 flex-col overflow-hidden", isDark ? "bg-[#172B45] text-white" : "bg-white text-[#172B45]") }>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y p-3 pb-4 space-y-4 [scrollbar-width:thin]">
        
        {/* TRADE TYPE */}
        {showTypeSelector && <div className="space-y-2">
          <label htmlFor="derived-trade-type" className="text-[9px] font-bold text-[#788596] uppercase tracking-[0.2em] block">Trade type</label>
          <div className="relative">
            <AppSelect
              id="derived-trade-type"
              value={activeType}
              disabled={accountMode === "REAL" && (catalogueLoading || availableTypes.length === 0)}
              onChange={event => { setActiveType(event.target.value as ContractType); setPendingSide(null); }}
              className="w-full min-w-0 appearance-none rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] px-3 py-2.5 pr-10 text-sm font-semibold text-[#172B45] outline-none transition focus:border-[#2D7D34] focus:ring-2 focus:ring-[#2D7D34]/15"
            >
              {availableTypes.map(type => (
                <option key={type.id} value={type.id}>{type.label}</option>
              ))}
            </AppSelect>
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-[#788596]">
              <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4">
                <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
          <p className="text-[10px] leading-4 text-[#788596]">Choose the contract type to update the available trade options and quote.</p>
        </div>}

        {/* DIGIT SELECTOR (Matches/Differs, Over/Under) */}
        {activeRules.needsDigit && (
          <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex items-center gap-2 mb-1">
              <Hash className="w-3 h-3 text-[#2D7D34]" />
              <label className="text-[9px] font-bold text-[#788596] uppercase tracking-[0.2em] block">{c(locale, "targetDigit")}</label>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => (
                <button
                  key={d}
                  onClick={() => setSelectedDigit(d)}
                  className={cn(
                    "py-2.5 font-mono font-bold border transition-all rounded-lg text-xs",
                    selectedDigit === d 
                      ? "bg-[#2D7D34] border-[#2D7D34] text-white shadow-md" 
                      : "bg-[#F0F8F2] border-[#DDE8DF] text-[#172B45] hover:border-[#2D7D34]/50"
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* DURATION */}
        <div className="space-y-2">
          <label className="text-[9px] font-bold text-[#788596] uppercase tracking-[0.2em] block">{c(locale, "duration")}</label>
          <div className="flex gap-1 p-1 bg-[#F0F8F2] border border-[#DDE8DF] rounded-lg">
            {availableUnits.map(u => (
              <button 
                key={u.id} 
                onClick={() => { setUnit(u.id); setDuration(u.min); }} 
                className={cn(
                  'flex-1 py-1.5 text-[8px] font-bold uppercase rounded-md transition-all', 
                  unit === u.id ? 'bg-white text-[#2D7D34] shadow-sm' : 'text-[#788596]'
                )}
              >
                {u.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setDuration(d => Math.max(durationRange.min, d - 1))} className="p-3 bg-[#F0F8F2] border border-[#DDE8DF] rounded-lg hover:bg-[#F0F0F0]"><Minus className="w-3.5 h-3.5" /></button>
            <div className="flex-grow p-3 bg-[#F0F8F2] border border-[#DDE8DF] text-center font-mono font-bold text-sm rounded-lg">
              {duration} {durationRange.label}
            </div>
            <button onClick={() => setDuration(d => Math.min(durationRange.max, d + 1))} className="p-3 bg-[#F0F8F2] border border-[#DDE8DF] rounded-lg hover:bg-[#F0F0F0]"><Plus className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        {/* STAKE */}
        <div className="space-y-2">
          <div className="flex justify-between items-baseline">
            <label className="text-[9px] font-bold text-[#788596] uppercase tracking-[0.2em]">{c(locale, "stakeUsd")}</label>
            <span className="text-[8px] font-bold text-[#788596] uppercase opacity-50">BAL: ${formatNumber(balance)}</span>
          </div>
          <input 
            type="number" 
            value={stake} 
            onChange={e => setStake(Number(e.target.value))} 
            className="w-full min-w-0 rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-3 text-center font-mono text-lg font-bold outline-none focus:border-[#2D7D34]"
          />
        </div>

        {/* LIVE PRICE + SERVER QUOTE */}
        <div className="w-full min-w-0 rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[8px] font-bold uppercase tracking-widest text-[#788596]">Derived price feed</p>
              <p className="mt-1 font-mono text-base font-bold text-[#172B45]">
                {livePrice !== null && Number.isFinite(livePrice) ? livePrice.toFixed(2) : 'Waiting for tick'}
              </p>
            </div>
            <span className={cn("rounded-full border px-2 py-1 text-[8px] font-bold uppercase tracking-wide", livePrice !== null && Number.isFinite(livePrice) ? "border-[#ABEFC6] bg-[#EAF7EB] text-[#2D7D34]" : "border-[#DDE8DF] bg-white text-[#788596]")}>
              {livePrice !== null && Number.isFinite(livePrice) ? "Engine connected" : "No live price"}
            </span>
          </div>
          <div className="flex justify-between text-[9px] font-bold uppercase text-[#788596]">
            <span>{accountMode === 'REAL' ? 'Provider quote' : 'House edge · server quote'}</span>
            <span>{isQuoteLoading ? '…' : accountMode === 'REAL' ? 'DERIV' : houseEdgePercent.toFixed(2) + '%'}</span>
          </div>
          <div className="flex justify-between text-[9px] font-bold uppercase text-[#788596]">
            <span>Gross multiplier</span>
            <span className="font-mono text-[#172B45]">{isQuoteLoading || !quote ? '…' : multiplier.toFixed(2) + '×'}</span>
          </div>
          <div className="flex justify-between text-[9px] font-bold uppercase text-[#788596]">
            <span>{c(locale, "potentialProfit")}</span>
            <span className="text-[#2D7D34]">{isQuoteLoading || !quote ? '…' : '+' + formatNumber(potentialProfit)}</span>
          </div>
          <div className="flex justify-between items-baseline border-t border-[#DDE8DF] pt-2">
            <span className="text-[10px] font-bold uppercase text-[#172B45]">{c(locale, "totalPayout")}</span>
            <span className="text-lg font-mono font-bold text-[#172B45]">{isQuoteLoading || !quote ? '…' : '$' + formatNumber(potentialPayout)}</span>
          </div>
        </div>

        {/* Readiness Checklist */}
        {problem && <p role="status" className="text-[10px] leading-4 text-[#788596]">{problem.message || problem.label}</p>}

        {message && (
          <div className={cn('p-3 text-[9px] font-bold uppercase border flex items-center gap-2 rounded-lg', message.kind === 'error' ? 'bg-[#C43D3D]/10 border-[#C43D3D] text-[#C43D3D]' : 'bg-[#2D7D34]/10 border-[#2D7D34] text-[#2D7D34]')}>
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{message.text}</span>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-[#DDE8DF] bg-white">
        {accountMode === 'REAL' && !live.ready && (
          <div className="max-h-[24dvh] overflow-y-auto overscroll-y-contain touch-pan-y px-3 pt-2 [scrollbar-width:thin]">
            <LiveAccessPanel market="derived" status={live.status} loading={live.loading} error={live.error} onOptIn={live.setOptIn} />
          </div>
        )}
        <div className="shrink-0 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            data-trade-review="true"
            disabled={!selectedActionSide || !!problem || isProcessing || isQuoteLoading || !quote}
            onClick={() => selectedActionSide && handleFire(selectedActionSide)}
            className={cn(
              "w-full min-h-11 rounded-xl border-0 py-3 text-white text-xs font-bold uppercase tracking-wider transition-all disabled:cursor-not-allowed disabled:opacity-50",
              selectedActionSide && isGreen(selectedActionSide) ? "bg-[#2D7D34] hover:bg-[#147a54]" : "bg-[#C43D3D] hover:bg-[#a13232]"
            )}
          >
            Review {selectedActionSide?.replaceAll('_', ' ') || 'contract'}
          </button>
        </div>
      </div>
      <OrderConfirmationDialog
        presentation={confirmationPresentation}
        variant="derived"
        open={isConfirmOpen}
        side={pendingSide || availableSides[0]}
        instrument={instrument.symbol}
        amount={`${formatNumber(stake, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        orderType={activeRules.label}
        details={[
          { label: 'Duration', value: `${duration} ${durationRange.label.toLowerCase()}` },
          ...(activeRules.needsDigit ? [{ label: 'Target digit', value: selectedDigit }] : []),
          { label: 'Entry price', value: accountMode === 'REAL' ? (isQuoteLoading || !serverQuote?.spot ? 'Waiting for quote' : Number(serverQuote.spot).toFixed(2)) : (livePrice !== null ? livePrice.toFixed(2) : 'Waiting for tick') },
          { label: 'Potential payout', value: isQuoteLoading || !quote ? 'Calculating…' : `${formatNumber(potentialPayout, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: 'Potential profit', value: isQuoteLoading || !quote ? 'Calculating…' : `+${formatNumber(potentialProfit, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: 'Account', value: accountMode === 'REAL' ? 'Live account' : 'Practice account' },
        ]}
        isProcessing={isProcessing || isQuoteLoading || !quote}
        onCancel={() => { if (!isProcessing) { setIsConfirmOpen(false); setPendingSide(null); } }}
        onConfirm={() => { void confirmContract(); }}
      />
    </div>
  );
}
