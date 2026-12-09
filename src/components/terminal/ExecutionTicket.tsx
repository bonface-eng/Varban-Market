'use client';

/**
 * @fileOverview Order ticket for forex, CFDs and crypto.
 * The Buy and Sell buttons carry the live price and the order's parameters
 * (amount, order type, leverage, stop loss, take profit), and the order is checked
 * before it can be sent.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useUser, useFirestore, useDoc } from '@/firebase';
import { Instrument } from '@/app/lib/instruments';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';
import { Check, Info, Loader2 } from 'lucide-react';
import OrderConfirmationDialog from './OrderConfirmationDialog';
import type { ReadinessItem } from './TradeReadinessChecklist';
import { getTradingParams, fmtPrice } from '@/app/lib/trading-params';
import { useLiveTrading, newIdempotencyKey, liveErrorMessage } from '@/app/lib/live-trading';
import { useToast } from '@/components/ui/toast';
import LiveAccessPanel from './LiveAccessPanel';
import DerivedTradeControls from './DerivedTradeControls';

interface ExecutionTicketProps {
  instrument: Instrument;
  livePrice: number | null | undefined;
  marketStatus?: 'Open' | 'Closed' | 'Stale' | 'Unavailable';
  balance: number;
  onExecute: (params: any) => any;
  accountMode: 'REAL' | 'DEMO';
  initialSide?: 'BUY' | 'SELL';
  confirmationPresentation?: 'dialog' | 'sidebar';
  onReferencePriceChange?: (price: number | null) => void;
  showDualSideButtons?: boolean;
}

type OrderType = 'MARKET' | 'LIMIT' | 'STOP';
type TradingMode = 'SPOT' | 'DURATION';
type Side = 'BUY' | 'SELL';

const num = (v: string) => (v.trim() === '' ? NaN : Number(v));
const usd = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ExecutionTicket({ instrument, livePrice, marketStatus, balance, onExecute, accountMode, initialSide = 'BUY', confirmationPresentation = 'dialog', onReferencePriceChange, showDualSideButtons = false }: ExecutionTicketProps) {
  const { locale } = useTranslation();
  const { toast } = useToast();
  const { user } = useUser();
  const db = useFirestore();
  const { data: accountProfile } = useDoc<any>(db, user ? `users/${user.uid}` : null);
  const tradingPreferences = accountProfile?.preferences?.trading;
  const isAdmin = accountProfile?.status?.role === 'Admin' || accountProfile?.status?.role === 'admin';
  const savedStake = Number(tradingPreferences?.defaultStake);
  const preferredStake = Number.isFinite(savedStake) && savedStake > 0
    ? savedStake
    : Math.max(instrument.minStake, 50);
  const isDerivedMarket = instrument.category === 'Synthetic Indices';
  const isLive = accountMode === 'REAL';
  const live = useLiveTrading('standard', isLive && !isDerivedMarket);
  const liveLimits = live.status?.limits || null;
  const attemptKey = useRef<{ sig: string; key: string } | null>(null);

  const [mode, setMode] = useState<TradingMode>('SPOT');
  const [side, setSide] = useState<Side>(initialSide);
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [amount, setAmount] = useState<number>(Math.max(instrument.minStake, 50));
  const [duration, setDuration] = useState<string>('5m');
  const [pendingPrice, setPendingPrice] = useState('');
  const [useSL, setUseSL] = useState(false);
  const [slPrice, setSlPrice] = useState('');
  const [useTP, setUseTP] = useState(false);
  const [tpPrice, setTpPrice] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [preferencesApplied, setPreferencesApplied] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [houseQuote, setHouseQuote] = useState<{ bid: number; ask: number; quoteId: string; quotedAt: number; expiresAt: number } | null>(null);

  useEffect(() => { setSide(initialSide); }, [initialSide]);
  useEffect(() => {
    if (!accountProfile || preferencesApplied) return;
    const prefs = accountProfile.preferences?.trading;
    if (prefs?.defaultSide === 'BUY' || prefs?.defaultSide === 'SELL') setSide(prefs.defaultSide);
    if (prefs?.defaultOrderType === 'MARKET' || prefs?.defaultOrderType === 'LIMIT' || prefs?.defaultOrderType === 'STOP') setOrderType(prefs.defaultOrderType);
    const savedAmount = Number(prefs?.defaultStake);
    if (Number.isFinite(savedAmount) && savedAmount > 0) setAmount(Math.max(instrument.minStake, Math.min(savedAmount, instrument.maxStake)));
    setPreferencesApplied(true);
  }, [accountProfile, preferencesApplied, instrument.minStake, instrument.maxStake]);

  useEffect(() => { setSendError(null); }, [instrument.symbol, side, orderType, mode]);
  useEffect(() => {
    if (!isLive || isDerivedMarket || !user) {
      setHouseQuote(null);
      return;
    }
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/trade/live/quote?symbol=" + encodeURIComponent(instrument.symbol), {
          headers: { Authorization: "Bearer " + token },
          cache: "no-store",
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.source !== "VARBAN_HOUSE" || !data.quoteId) throw new Error(data.error || "House quote unavailable");
        if (active) setHouseQuote({
          bid: Number(data.bid), ask: Number(data.ask), quoteId: String(data.quoteId),
          quotedAt: Number(data.quotedAt), expiresAt: Number(data.expiresAt),
        });
      } catch {
        if (active) setHouseQuote(null);
      } finally {
        if (active) timer = setTimeout(() => { void refresh(); }, 2_500);
      }
    };
    void refresh();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [isLive, isDerivedMarket, user, instrument.symbol]);
  useEffect(() => { 
    setPendingPrice(''); setSlPrice(''); setTpPrice(''); setUseSL(false); setUseTP(false); 
    setAmount(Math.max(instrument.minStake, Math.min(preferredStake, instrument.maxStake))); 
  }, [instrument.symbol, preferredStake, instrument.minStake, instrument.maxStake]);

  const quoteMid = houseQuote ? (houseQuote.bid + houseQuote.ask) / 2 : null;
  const p = useMemo(() => {
    const base = getTradingParams(instrument, isLive && !isDerivedMarket && quoteMid ? quoteMid : livePrice);
    if (!base || !isLive || isDerivedMarket || !houseQuote) return base;
    return { ...base, bid: houseQuote.bid, ask: houseQuote.ask, mid: quoteMid as number };
  }, [instrument, livePrice, isLive, isDerivedMarket, houseQuote, quoteMid]);
  const houseQuoteFresh = Boolean(houseQuote && houseQuote.expiresAt > Date.now() &&
    Date.now() - houseQuote.quotedAt <= 5_000);
  const d = p?.decimals ?? 2;

  useEffect(() => {
    onReferencePriceChange?.(p && Number.isFinite(p.mid) && p.mid > 0 ? p.mid : null);
  }, [p?.mid, onReferencePriceChange]);

  const fillPrice = useMemo(() => {
    if (!p) return NaN;
    if (mode === 'SPOT' && orderType !== 'MARKET') return num(pendingPrice);
    return side === 'BUY' ? p.ask : p.bid;
  }, [p, mode, orderType, pendingPrice, side]);

  const maxLiveLeverage = isLive && liveLimits ? liveLimits.maxLeverage : Infinity;
  const leverage = mode === 'SPOT' ? Math.min(p?.leverage ?? 1, maxLiveLeverage) : 1;
  const positionSize = amount * leverage;
  const sl = useSL ? num(slPrice) : NaN;
  const tp = useTP ? num(tpPrice) : NaN;
  const pl = (target: number) => (Number.isFinite(target) && Number.isFinite(fillPrice) && fillPrice > 0
    ? positionSize * ((side === 'BUY' ? target - fillPrice : fillPrice - target) / fillPrice) : NaN);

  const readinessItems = useMemo((): ReadinessItem[] => {
    const items: ReadinessItem[] = [];

    // A provider-confirmed closed session blocks order entry in both account modes.
    if (marketStatus === 'Closed') {
      items.push({
        id: 'market-session',
        label: 'Market Session',
        status: 'error',
        message: 'Markets closed — trading will resume when markets open.'
      });
    }

    // 1. Market Feed
    const feedReady = (!!p && Number.isFinite(p.mid) && p.mid > 0) || (isLive && !isDerivedMarket && houseQuoteFresh);
    items.push({
      id: 'feed',
      label: 'Market Connection',
      status: feedReady ? 'ready' : 'error',
      message: feedReady ? undefined : (isLive && !isDerivedMarket ? 'Waiting for live market quote...' : 'Waiting for market data relay...')
    });

    // 2. Amount & Balance
    const minStakeLimit = isAdmin ? 0.1 : instrument.minStake;
    const maxStakeLimit = isLive ? Math.max(instrument.maxStake, 1_000_000) : instrument.maxStake;
    const amountFinite = Number.isFinite(amount);
    const amountRangeOk = amountFinite && amount >= minStakeLimit && amount <= maxStakeLimit;
    const balanceOk = amountFinite && amount <= balance;
    
    items.push({
      id: 'amount',
      label: 'Trade Amount',
      status: amountRangeOk && balanceOk ? 'ready' : 'error',
      message: !amountFinite ? 'Enter a valid amount.' : 
               !amountRangeOk ? `Stake must be between ${usd(minStakeLimit)} and ${usd(maxStakeLimit)}.` : 
               !balanceOk ? 'Insufficient wallet balance.' : undefined
    });

    // 3. Side/Direction
    items.push({
      id: 'direction',
      label: 'Direction',
      status: side ? 'ready' : 'ready',
      message: undefined
    });

    // 4. Order & Optional Risk Settings
    if (mode === 'SPOT') {
      const typeReady = orderType === 'MARKET' || (Number.isFinite(fillPrice) && fillPrice > 0);
      items.push({
        id: 'order_type',
        label: `${orderType} Configuration`,
        status: typeReady ? 'ready' : 'error',
        message: typeReady ? undefined : `Enter target price for ${orderType} order.`
      });

      if (useTP) {
        const tpValid = Number.isFinite(tp) && ((side === 'BUY' && tp > fillPrice) || (side === 'SELL' && tp < fillPrice));
        items.push({
          id: 'take_profit',
          label: 'Take Profit',
          status: tpValid ? 'ready' : 'error',
          message: tpValid ? undefined : `TP must be ${side === 'BUY' ? 'above' : 'below'} entry.`
        });
      }
      if (useSL) {
        const slValid = Number.isFinite(sl) && ((side === 'BUY' && sl < fillPrice) || (side === 'SELL' && sl > fillPrice));
        items.push({
          id: 'stop_loss',
          label: 'Stop Loss',
          status: slValid ? 'ready' : 'error',
          message: !Number.isFinite(sl) ? 'Enter a valid stop loss.' :
                   !slValid ? `SL must be ${side === 'BUY' ? 'below' : 'above'} entry.` : undefined
        });
      }
    }

    // 5. Account Authority
    if (isLive) {
      const available = live.status ? live.status.available : !live.error;
      items.push({
        id: 'authority',
        label: 'Account Authority',
        status: available ? 'ready' : 'error',
        message: available ? undefined : live.status?.availabilityReason ? liveErrorMessage(live.status.availabilityReason) : (live.error || 'Live trading status could not be verified.')
      });
    }

    return items;
  }, [p, amount, instrument, marketStatus, balance, side, mode, orderType, fillPrice, useSL, sl, useTP, tp, positionSize, isLive, live, locale, isAdmin, liveLimits, isDerivedMarket, houseQuoteFresh]);

  function lossAtStop(side: string, entry: number, stop: number, size: number) {
    const dir = side === 'BUY' ? 1 : -1;
    const move = (dir * (stop - entry)) / entry;
    return Math.abs(move * size);
  }

  const problem = readinessItems.find(i => i.status !== 'ready');
  const canExecuteSide = (targetSide: Side) => {
    const blockingProblem = readinessItems.find(i => i.status !== 'ready' && i.id !== 'take_profit' && i.id !== 'stop_loss');
    const targetEntry = !p ? NaN : mode === 'SPOT' && orderType !== 'MARKET'
      ? num(pendingPrice)
      : targetSide === 'BUY' ? p.ask : p.bid;
    const tpValid = mode !== 'SPOT' || !useTP || (Number.isFinite(tp) && (targetSide === 'BUY' ? tp > targetEntry : tp < targetEntry));
    const slValid = mode !== 'SPOT' || !useSL || (Number.isFinite(sl) && (targetSide === 'BUY' ? sl < targetEntry : sl > targetEntry));
    return !blockingProblem && !!p && !isSubmitting && tpValid && slValid;
  };

  const submitOrder = async (selectedSide: Side = side) => {
    if (!canExecuteSide(selectedSide)) return;
    const selectedFillPrice = mode === 'SPOT' && orderType !== 'MARKET'
      ? num(pendingPrice)
      : selectedSide === 'BUY' ? p.ask : p.bid;
    const selectedTpValid = !useTP || (Number.isFinite(tp) && (selectedSide === 'BUY' ? tp > selectedFillPrice : tp < selectedFillPrice));
    const selectedSlValid = !useSL || (Number.isFinite(sl) && (selectedSide === 'BUY' ? sl < selectedFillPrice : sl > selectedFillPrice));
    if (!selectedTpValid || !selectedSlValid) {
      setSendError(!selectedTpValid
        ? `Take profit must be ${selectedSide === 'BUY' ? 'above' : 'below'} the selected entry price.`
        : `Stop loss must be ${selectedSide === 'BUY' ? 'below' : 'above'} the selected entry price.`);
      return;
    }
    setIsSubmitting(true);
    setSendError(null);
    try {
      let idempotencyKey: string | undefined;
      if (isLive) {
        const sig = JSON.stringify([instrument.symbol, mode, orderType, selectedSide, amount, leverage, selectedFillPrice, useSL ? sl : null, useTP ? tp : null, mode === 'DURATION' ? duration : null]);
        if (attemptKey.current?.sig !== sig) attemptKey.current = { sig, key: newIdempotencyKey() };
        idempotencyKey = attemptKey.current.key;
      }
      const res = await onExecute({
        idempotencyKey,
        quoteId: isLive && !isDerivedMarket && houseQuoteFresh ? houseQuote?.quoteId : undefined,
        symbol: instrument.symbol,
        side: selectedSide,
        mode,
        orderType: mode === 'SPOT' ? orderType : 'MARKET',
        amount,
        entryPrice: selectedFillPrice,
        limitPrice: mode === 'SPOT' && orderType !== 'MARKET' ? selectedFillPrice : undefined,
        sl: useSL ? sl : undefined,
        tp: useTP ? tp : undefined,
        leverage,
        positionSize,
        duration: mode === 'DURATION' ? duration : undefined,
      });
      if (res && res.ok === false) {
        setSendError(res.error || 'We could not place this order.');
        toast({ variant: 'destructive', title: 'Execution failed', description: res.error || 'We could not place this order.' });
        return;
      }
      setSendError(null);
      const returnedExecutionPrice = Number(res?.executionPrice ?? res?.fillPrice);
      const hasReturnedExecutionPrice = Number.isFinite(returnedExecutionPrice) && returnedExecutionPrice > 0;
      const orderReference = res?.orderId ?? res?.order?.id;
      const tradeReceipt = {
        direction: selectedSide === 'BUY' ? 'up' as const : 'down' as const,
        label: selectedSide,
        symbol: instrument.symbol,
        stake: usd(amount),
        orderType: mode === 'DURATION' ? `${duration} timed contract` : orderType,
        reference: orderReference != null ? String(orderReference) : undefined,
      };
      if (res?.pending) {
        toast({
          variant: 'info',
          title: `${selectedSide} · ${instrument.symbol}`,
          description: res.message || 'Your order has been accepted and is awaiting execution confirmation. Do not resubmit.',
          trade: {
            ...tradeReceipt,
            state: 'Processing',
            price: Number.isFinite(selectedFillPrice) ? fmtPrice(selectedFillPrice, d) : undefined,
            priceLabel: 'Quoted price',
          }
        });
        setIsConfirmOpen(false);
        return;
      }
      attemptKey.current = null;
      toast({
        variant: 'success',
        title: `${selectedSide} · ${instrument.symbol}`,
        description: `Position opened · ${c(locale, 'orderSent', {
          side: c(locale, selectedSide === 'BUY' ? 'buy' : 'sell'),
          amount: usd(amount),
          symbol: instrument.symbol
        })}`,
        trade: {
          ...tradeReceipt,
          state: 'Opened',
          price: hasReturnedExecutionPrice ? fmtPrice(returnedExecutionPrice, d) : Number.isFinite(selectedFillPrice) ? fmtPrice(selectedFillPrice, d) : undefined,
          priceLabel: hasReturnedExecutionPrice ? 'Execution price' : 'Quoted price',
        }
      });
      setIsConfirmOpen(false);
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'We could not place this order.');
      toast({ variant: 'destructive', title: 'Transmission error', description: error instanceof Error ? error.message : 'We could not place this order.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const execute = (selectedSide: Side = side) => {
    if (!canExecuteSide(selectedSide)) return;
    setSide(selectedSide);
    if (tradingPreferences?.confirmOrders === false) {
      void submitOrder(selectedSide);
      return;
    }
    setIsConfirmOpen(true);
  };

  if (isDerivedMarket) {
    return <DerivedTradeControls instrument={instrument} livePrice={livePrice ?? null} balance={balance} accountMode={accountMode} onExecute={onExecute} confirmationPresentation={confirmationPresentation} />;
  }

  const buyOn = side === 'BUY';
  const sideColor = buyOn ? '#2D7D34' : '#C43D3D';
  const tag = mode === 'DURATION'
    ? `${duration} contract`
    : `${orderType === 'MARKET' ? 'Market' : orderType === 'LIMIT' ? 'Limit' : 'Stop'} · 1:${leverage}`;
  const extras = [useSL && Number.isFinite(sl) ? `SL ${fmtPrice(sl, d)}` : '', useTP && Number.isFinite(tp) ? `TP ${fmtPrice(tp, d)}` : ''].filter(Boolean).join(' · ');

  const chip = (on: boolean) =>
    cn('py-2.5 text-xs font-bold border transition-colors rounded-xl', on ? 'bg-[#2D7D34] text-white border-[#2D7D34]' : 'bg-white text-[#788596] border-[#DDE8DF] hover:border-[#2D7D34]/50');
  const field = 'w-full p-3 bg-[#F0F8F2] border border-[#DDE8DF] font-mono text-lg font-bold focus:border-[#2D7D34] outline-none text-[#172B45] rounded-xl';

  const PriceBox = ({ on, setOn, value, setValue, label, hint, est }: { on: boolean; setOn: (v: boolean) => void; value: string; setValue: (v: string) => void; label: string; hint: string; est: number }) => (
    <div className="space-y-2">
      <button type="button" onClick={() => setOn(!on)} className="flex items-center gap-2.5" aria-pressed={on}>
        <span className={cn('w-4 h-4 border flex items-center justify-center rounded-sm', on ? 'bg-[#2D7D34] border-[#2D7D34]' : 'border-[#C4C4C4]')}>{on && <Check className="w-3 h-3 text-white" />}</span>
        <span className="text-xs font-bold text-[#172B45]">{label}</span>
      </button>
      {on && (
        <div className="pl-6 space-y-1">
          <input type="number" inputMode="decimal" step="any" placeholder={hint} value={value} onChange={(e) => setValue(e.target.value)} className={field} />
          {Number.isFinite(est) && <p className={cn('text-[11px] font-bold', est >= 0 ? 'text-[#2D7D34]' : 'text-[#C43D3D]')}>About {usd(est)} if it is reached</p>}
        </div>
      )}
    </div>
  );

  return (
    <div className="relative flex h-full min-h-0 w-full min-w-0 max-w-full flex-col overflow-hidden bg-white select-none">
      <p className="px-4 py-1.5 text-[11px] text-[#788596] bg-[#F0F8F2] border-b border-[#DDE8DF] flex justify-between">
        <span>Spread {p ? `${fmtPrice(p.spread, d)} (${p.spreadPct}%)` : '—'}</span>
        <span>Leverage up to 1:{p?.leverage ?? '—'}</span>
      </p>

      <div className="grid grid-cols-2 gap-3 px-3 py-3 shrink-0">
        {([['SPOT', 'Spot market'], ['DURATION', 'Timed contract']] as [TradingMode, string][]).map(([m, label]) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={cn('relative rounded-xl border-0 bg-[#F0F8F2] py-3 text-xs font-bold transition-colors', mode === m ? 'bg-[#EEF3FF] text-[#2D7D34] shadow-sm ' : 'text-[#788596] hover:bg-[#F0F2F5]')}>
            {label}
          </button>
        ))}
      </div>

      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-5 [scrollbar-width:thin]">
        {mode === 'SPOT' ? (
          <>
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#172B45]">{c(locale, "orderType")}</label>
              <div className="grid grid-cols-3 gap-1">
                {(['MARKET', 'LIMIT', 'STOP'] as OrderType[]).map((t) => (
                  <button key={t} type="button" onClick={() => setOrderType(t)} className={chip(orderType === t)}>{t === 'MARKET' ? c(locale, 'marketOrder') : t === 'LIMIT' ? c(locale, 'limitOrder') : c(locale, 'stopOrder')}</button>
                ))}
              </div>
              <p className="text-[11px] text-[#788596]">
                {orderType === 'MARKET' ? 'Trades straight away at the current price.' : orderType === 'LIMIT' ? 'Waits for a better price than now.' : 'Waits for the price to move through your level.'}
              </p>
            </div>
            {orderType !== 'MARKET' && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#172B45]" htmlFor="pending-price">{orderType === 'LIMIT' ? c(locale, 'limitPrice') : c(locale, 'stopPrice')}</label>
                <input id="pending-price" type="number" inputMode="decimal" step="any" value={pendingPrice} onChange={(e) => setPendingPrice(e.target.value)} placeholder={p ? fmtPrice(p.mid, d) : ''} className={field} />
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#172B45]">{c(locale, "howLong")}</label>
            <div className="grid grid-cols-5 gap-1">
              {['1m', '5m', '15m', '30m', '1h'].map((t) => (
                <button key={t} type="button" onClick={() => setDuration(t)} className={chip(duration === t)}>{t}</button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-end justify-between">
            <label className="text-xs font-bold text-[#172B45]" htmlFor="order-amount">{c(locale, "amountUsd")}</label>
            <span className="text-[11px] text-[#788596]">Available {usd(balance)}</span>
          </div>
          <input id="order-amount" type="number" inputMode="decimal" min={isAdmin ? 0.1 : instrument.minStake} value={Number.isFinite(amount) ? amount : ''} onChange={(e) => setAmount(Number(e.target.value))} className={cn(field, 'text-2xl')} />
          <div className="grid grid-cols-4 gap-1.5">
            {[10, 25, 50, 100].map((pct) => (
              <button key={pct} type="button" onClick={() => setAmount(Math.max(0, Math.floor((balance * pct) / 100)))} className="py-2 border border-[#DDE8DF] text-[11px] font-bold text-[#788596] hover:border-[#2D7D34] hover:text-[#2D7D34] rounded-xl">{pct}%</button>
            ))}
          </div>
          <p className="text-[11px] text-[#788596]">{balance > 0 && Number.isFinite(amount) ? c(locale, 'amountRangeNote', { min: usd(isAdmin ? 0.1 : instrument.minStake), max: usd(instrument.maxStake), share: ((amount / balance) * 100).toFixed(1) }) : c(locale, 'amountRangeSimple', { min: usd(isAdmin ? 0.1 : instrument.minStake), max: usd(instrument.maxStake) })}</p>
        </div>

        {mode === 'SPOT' && (
          <div className="space-y-4 pt-4 border-t border-[#F0F0F0]">
            <PriceBox on={useSL} setOn={setUseSL} value={slPrice} setValue={setSlPrice} label={c(locale, "stopLossLimit")} hint={p ? fmtPrice(buyOn ? p.mid * 0.99 : p.mid * 1.01, d) : c(locale, 'price')} est={pl(sl)} />
            <PriceBox on={useTP} setOn={setUseTP} value={tpPrice} setValue={setTpPrice} label="Take profit (locks in a gain)" hint={p ? fmtPrice(buyOn ? p.mid * 1.01 : p.mid * 0.99, d) : 'Price'} est={pl(tp)} />
          </div>
        )}

        <div className="p-3 bg-[#F0F8F2] border border-[#DDE8DF] text-xs space-y-1.5 rounded-xl">
          {mode === 'SPOT' ? (
            <>
              <div className="flex justify-between"><span className="text-[#788596]">{c(locale, "entryPrice")}</span><span className="font-bold font-mono">{Number.isFinite(fillPrice) ? fmtPrice(fillPrice, d) : '—'}</span></div>
              <div className="flex justify-between"><span className="text-[#788596]">{c(locale, "youPutIn")}</span><span className="font-bold">{usd(amount || 0)}</span></div>
              <div className="flex justify-between"><span className="text-[#788596]">Position size (1:{leverage})</span><span className="font-bold">{usd(positionSize || 0)}</span></div>
            </>
          ) : (
            <>
              <div className="flex justify-between"><span className="text-[#788596]">{c(locale, "paysIfRight")}</span><span className="font-bold text-[#2D7D34]">85%</span></div>
              <div className="flex justify-between"><span className="text-[#788596]">{c(locale, "youGetBack")}</span><span className="font-bold font-mono">{usd((amount || 0) * 1.85)}</span></div>
            </>
          )}
          <p className="text-[10px] text-[#788596] pt-1">{c(locale, "estimateNotice")}</p>
        </div>

        {/* Trade Readiness Checklist */}
        {problem && <p role="status" className="text-[10px] leading-4 text-[#788596]">{problem.message || problem.label}</p>}

        {sendError && <p role="alert" className="p-3 text-xs font-bold bg-[#C43D3D]/5 border border-[#C43D3D]/30 text-[#C43D3D] rounded-xl">{sendError}</p>}
      </div>

      <div className="shrink-0 border-t border-[#DDE8DF] bg-white">
        {accountMode === 'REAL' && !live.ready && (
          <div className="max-h-[24dvh] overflow-y-auto overscroll-y-contain touch-pan-y px-3 pt-2 [scrollbar-width:thin]">
            <LiveAccessPanel market="standard" status={live.status} loading={live.loading} error={live.error} onOptIn={live.setOptIn} />
          </div>
        )}
        <div className="shrink-0 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {showDualSideButtons ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => execute('SELL')}
                disabled={!canExecuteSide('SELL')}
                className={cn('min-w-0 rounded-xl bg-[#C43D3D] px-2 py-3 text-white transition-opacity active:scale-[0.99] flex flex-col items-center justify-center', !canExecuteSide('SELL') && 'bg-[#DDE8DF] cursor-not-allowed')}
              >
                {isSubmitting && side === 'SELL' ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                  <>
                    <span className="text-xs font-bold uppercase tracking-wider">{c(locale, 'sell')}</span>
                    <span className="mt-1 text-sm font-mono font-bold">{p ? fmtPrice(p.bid, d) : '—'}</span>
                    <span className="mt-1 text-[10px] opacity-90">{usd(amount || 0)} · {tag}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => execute('BUY')}
                disabled={!canExecuteSide('BUY')}
                className={cn('min-w-0 rounded-xl bg-[#2D7D34] px-2 py-3 text-white transition-opacity active:scale-[0.99] flex flex-col items-center justify-center', !canExecuteSide('BUY') && 'bg-[#DDE8DF] cursor-not-allowed')}
              >
                {isSubmitting && side === 'BUY' ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                  <>
                    <span className="text-xs font-bold uppercase tracking-wider">{c(locale, 'buy')}</span>
                    <span className="mt-1 text-sm font-mono font-bold">{p ? fmtPrice(p.ask, d) : '—'}</span>
                    <span className="mt-1 text-[10px] opacity-90">{usd(amount || 0)} · {tag}</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => execute(side)}
              disabled={!!problem || isSubmitting}
              style={problem ? undefined : { backgroundColor: sideColor }}
              className={cn('w-full py-3 text-white transition-opacity active:scale-[0.99] flex flex-col items-center justify-center rounded-xl shadow-lg', (problem || isSubmitting) && 'bg-[#DDE8DF] cursor-not-allowed shadow-none')}
            >
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                <>
                  <span className="block text-base font-bold">
                    {buyOn ? c(locale, 'buy') : c(locale, 'sell')} {usd(amount || 0)}{Number.isFinite(fillPrice) ? ` ${c(locale, 'atPrice')} ${fmtPrice(fillPrice, d)}` : ''}
                  </span>
                  <span className="block text-[11px] font-bold opacity-90">{tag}{extras ? ` · ${extras}` : ''}</span>
                </>
              )}
            </button>
          )}
          {showDualSideButtons && extras && <p className="mt-2 text-center text-[10px] text-[#788596]">{extras}</p>}
        </div>
      </div>
      <OrderConfirmationDialog
        presentation={confirmationPresentation}
        open={isConfirmOpen}
        side={side}
        instrument={instrument.symbol}
        amount={usd(amount)}
        orderType={mode === 'DURATION' ? `${duration} timed contract` : `${orderType} order`}
        details={[
          { label: 'Estimated entry', value: Number.isFinite(fillPrice) ? fmtPrice(fillPrice, d) : 'Unavailable' },
          { label: 'Position size', value: usd(positionSize || 0) },
          ...(useSL && Number.isFinite(sl) ? [{ label: 'Stop loss', value: fmtPrice(sl, d) }] : []),
          ...(useTP && Number.isFinite(tp) ? [{ label: 'Take profit', value: fmtPrice(tp, d) }] : []),
          { label: 'Account', value: accountMode === 'REAL' ? 'Live account' : 'Practice account' },
        ]}
        isProcessing={isSubmitting}
        onCancel={() => setIsConfirmOpen(false)}
        onConfirm={() => { void submitOrder(); }}
      />
    </div>
  );
}