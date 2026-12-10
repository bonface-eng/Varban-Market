'use client';

/**
 * @fileOverview Institutional Mobile Terminal for Derived Markets.
 */

import { useAccountMode } from "@/app/lib/use-account-mode";
import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Globe,
  History,
  Star,
  ArrowLeftRight,
  Menu,
  X,
  Search,
  Zap,
  Activity,
  ChevronDown,
} from 'lucide-react';
import { Instrument, AVAILABLE_INSTRUMENTS } from '@/app/lib/instruments';
import { SyntheticFeedStatus } from '@/app/lib/synthetic/use-synthetic-feed';
import { useUser, useDoc, useFirestore } from '@/firebase';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';
import { cn } from '@/app/lib/utils';
import SyntheticChart from './SyntheticChart';
import { DEFAULT_DERIVED_CHART_APPEARANCE } from "@/app/lib/derived-chart-appearance";
import type { DerivedChartAppearance } from "@/app/lib/derived-chart-appearance";
import DigitStats from './DigitStats';
import DerivedTradeControls from './DerivedTradeControls';
import TradeParametersDrawer from './TradeParametersDrawer';
import { Card } from '@/components/ui/card';
import ProfileDropdown from '@/components/layout/ProfileDropdown';
import AccountModeSelector from '@/components/layout/AccountModeSelector';
import MobileBottomNav from '@/components/layout/MobileBottomNav';
import NotificationCenter from '@/components/notifications/NotificationCenter';
import ProfileAvatar from '@/components/layout/ProfileAvatar';
import AuthedSidebar from '@/components/layout/AuthedSidebar';
import MobilePermissionAudit from '@/components/layout/MobilePermissionAudit';
import DerivedWatchlistPanel from './DerivedWatchlistPanel';
import AppSelect from '@/components/ui/app-select';
import { CONTRACT_TYPES, ContractSide, ContractType } from '@/app/lib/synthetic/derived-contracts';

type MobileView = 'MARKETS' | 'CHART' | 'WATCHLIST' | 'ORDERS';

interface MobileDerivedTerminalProps {
  activeInst: Instrument;
  onSelect: (inst: Instrument) => void;
  ticks: any[];
  lastTick: any;
  loading: boolean;
  feedStatus?: SyntheticFeedStatus;
  source?: 'SYNTHETIC' | 'DERIV';
  onExecute: (params: any) => Promise<{ ok: boolean; error?: string } | any> | { ok: boolean; error?: string } | void;
  rows?: { positions: any[]; history: any[] };
  contractLines?: any[];
  onClosePosition?: (id: string) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string } | void;
  instruments?: Instrument[];
  chartAppearance?: DerivedChartAppearance;
}

export default function MobileDerivedTerminal({
  activeInst,
  onSelect,
  ticks,
  lastTick,
  loading,
  feedStatus = 'connecting',
  source = 'SYNTHETIC',
  onExecute,
  rows = { positions: [], history: [] },
  contractLines = [],
  onClosePosition,
  instruments = AVAILABLE_INSTRUMENTS.filter(i => i.category === 'Synthetic Indices'),
  chartAppearance = DEFAULT_DERIVED_CHART_APPEARANCE,
}: MobileDerivedTerminalProps) {
  const { user } = useUser();
  const db = useFirestore();
  const { formatNumber, locale } = useTranslation();
  const { data: profile } = useDoc<any>(db, user ? `users/${user.uid}` : null);

  const [activeView, setActiveView] = useState<MobileView>('CHART');
  const [selectedType, setSelectedType] = useState<ContractType>('RISE_FALL');
  const [selectedSide, setSelectedSide] = useState<ContractSide>('RISE');
  const [availableTradeTypes, setAvailableTradeTypes] = useState(CONTRACT_TYPES.map(type => ({ id: type.id as ContractType, label: type.label })));
  const selectedContract = CONTRACT_TYPES.find(type => type.id === selectedType) || CONTRACT_TYPES[0];
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const {
    mode: accountMode,
    setMode: setAccountMode,
    demoBalance,
    realBalance,
    balance,
    currency,
    profileLoading,
    profileError,
  } = useAccountMode();
  const [search, setSearch] = useState("");
  const [closingPositionId, setClosingPositionId] = useState<string | null>(null);
  const [closePositionError, setClosePositionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  const activeBalance = accountMode === 'REAL' ? (profile?.balance || 0) : demoBalance;

  const filteredInstruments = useMemo(() =>
    instruments.filter(i =>
      (i.symbol.toLowerCase().includes(search.toLowerCase()) ||
       i.name.toLowerCase().includes(search.toLowerCase()))
    )
  , [search, instruments]);

  const handleClosePosition = async (id: string) => {
    if (!onClosePosition || closingPositionId) return;
    setClosingPositionId(id);
    setClosePositionError(null);
    try {
      const result = await onClosePosition(id);
      if (result && result.ok === false) setClosePositionError(result.error || "The contract could not be closed. Try again.");
    } catch (error) {
      setClosePositionError(error instanceof Error ? error.message : "The contract could not be closed. Try again.");
    } finally {
      setClosingPositionId(null);
    }
  };

  const handleLocalExecute = async (params: any) => {
    try {
      const result = await onExecute(params);
      if (result && result.ok === false) return result;
      setIsDrawerOpen(false);
      setActiveView('ORDERS');
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Contract could not be saved.' };
    }
  };

  return (
    <div className="fixed inset-0 flex w-full max-w-full min-w-0 flex-col overflow-hidden bg-white text-[#191719] z-[200]">
      <MobilePermissionAudit />
      <header className="relative z-50 flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-[#E7E3E0] bg-white px-3 dark:border-[#1E3044] dark:bg-[#101B28]">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Open navigation"
            aria-expanded={isMenuOpen}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E7E3E0] bg-white text-[#191719] transition hover:bg-[#F8F4EF] dark:border-[#1E3044] dark:bg-[#101B28] dark:text-[#EDF4F0]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <AccountModeSelector
            mode={accountMode}
            currency={currency}
            balance={balance}
            realBalance={realBalance}
            demoBalance={demoBalance}
            loading={profileLoading}
            error={profileError}
            onSelectMode={setAccountMode}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {user && <NotificationCenter />}
          <button
            data-profile-trigger
            aria-label="Account menu"
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="w-8 h-8 rounded-full bg-[#F36B0B] text-white flex items-center justify-center font-bold text-xs overflow-hidden"
          >
            <ProfileAvatar user={user} profile={profile} className="h-full w-full rounded-full object-cover" />
          </button>
        </div>
      </header>
      <div className="grid grid-cols-4 border-b border-[#E7E3E0] bg-[#F7FBF8] px-2 py-1.5 gap-1 shrink-0 dark:border-[#1E3044] dark:bg-[#152334]">
        <button onClick={() => setActiveView('MARKETS')} className={cn("flex min-w-0 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors", activeView === 'MARKETS' ? "bg-[#F8F4EF] text-[#D95800]" : "text-[#777477]")}><Globe className="h-3.5 w-3.5" /><span>Markets</span></button>
        <button onClick={() => setActiveView('WATCHLIST')} className={cn("flex min-w-0 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors", activeView === 'WATCHLIST' ? "bg-[#F8F4EF] text-[#D95800]" : "text-[#777477]")}><Star className="h-3.5 w-3.5" /><span>Watchlist</span></button>
        <button onClick={() => setActiveView('CHART')} className={cn("flex min-w-0 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors", activeView === 'CHART' ? "bg-[#F8F4EF] text-[#D95800]" : "text-[#777477]")}><ArrowLeftRight className="h-3.5 w-3.5" /><span>Trade</span></button>
        <button onClick={() => setActiveView('ORDERS')} className={cn("flex min-w-0 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors", activeView === 'ORDERS' ? "bg-[#F8F4EF] text-[#D95800]" : "text-[#777477]")}><History className="h-3.5 w-3.5" /><span>Positions</span></button>
      </div>

      <div className="z-40 shrink-0 border-b border-[#E7E3E0] bg-white px-3 py-2.5">
        <label htmlFor="derived-mobile-trade-type" className="mb-1 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#777477]">Trade type</label>
        <div className="relative">
          <AppSelect
            id="derived-mobile-trade-type"
            value={selectedType}
            onChange={event => {
              const nextType = event.target.value as ContractType;
              setSelectedType(nextType);
              const nextContract = CONTRACT_TYPES.find(type => type.id === nextType) || CONTRACT_TYPES[0];
              setSelectedSide(nextContract.sides[0]);
            }}
            className="w-full appearance-none rounded-lg border border-[#E7E3E0] bg-white px-3 py-2.5 pr-9 text-xs font-semibold text-[#191719] outline-none focus:border-[#2D7D34]"
          >
            {availableTradeTypes.map(type => <option key={type.id} value={type.id}>{type.id === "RISE_FALL" ? "Rise / Fall (Up / Down)" : type.label}</option>)}
          </AppSelect>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777477]" />
        </div>
      </div>

      <main className="relative flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden bg-[#F8F4EF]">
        {activeView === 'MARKETS' && (
          <div className="h-full flex flex-col bg-[#F8F4EF] animate-in fade-in duration-300">
            <div className="p-4 bg-white border-b border-[#E7E3E0] space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777477]" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder={c(locale, "searchRegistry")}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#F8F4EF] border border-[#E7E3E0] text-xs focus:outline-none rounded-xl"
                />
              </div>
            </div>
            <div className="flex-grow overflow-y-auto no-scrollbar divide-y divide-[#E7E3E0]">
              {filteredInstruments.map(inst => (
                <button
                  key={inst.symbol}
                  onClick={() => { onSelect(inst); setActiveView('CHART'); }}
                  className="w-full p-4 bg-white flex items-center justify-between group"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-[#2D7D34] flex items-center justify-center shrink-0 shadow-sm">
                       <span className="text-[10px] font-bold text-white font-mono">{inst.symbol.replace(/\D/g, '')}</span>
                    </div>
                    <div className="text-left">
                      <span className="text-xs font-mono font-bold block uppercase text-[#2D7D34]">{inst.name}</span>
                      <span className="text-[9px] text-[#777477] uppercase block">{c(locale, "syntheticNode")}</span>
                    </div>
                  </div>
                  <ChevronDown className="w-4 h-4 text-[#E7E3E0] -rotate-90" />
                </button>
              ))}
            </div>
          </div>
        )}

        {activeView === 'WATCHLIST' && <DerivedWatchlistPanel instruments={instruments} activeSymbol={activeInst.symbol} livePrice={lastTick?.price ?? null} feedStatus={feedStatus} onSelect={(instrument) => { onSelect(instrument); setActiveView('CHART'); }} />}

        {activeView === 'CHART' && (
          <>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-white animate-in fade-in duration-300">
            <section aria-label="Live price chart" className="h-[52dvh] min-h-[280px] shrink-0 overflow-hidden bg-white">
              <SyntheticChart compact activeInst={activeInst} ticks={ticks} lastTick={lastTick} loading={loading} feedStatus={feedStatus} source={source} contractLines={contractLines} onSelectMarket={onSelect} appearance={chartAppearance} />
            </section>
            <section aria-label="Last digit statistics" className="h-[26dvh] min-h-[180px] shrink-0 overflow-hidden border-t border-[#E7E3E0] bg-white px-3 py-2">
              <DigitStats compact symbol={activeInst.symbol} livePrice={lastTick?.price ?? null} ticks={ticks} />
            </section>
            <section aria-label="Trade actions" className="grid shrink-0 grid-cols-2 gap-2 border-t border-[#E7E3E0] bg-white p-3">
              {selectedContract.sides.map((side: ContractSide, index: number) => {
                const isUp = ['RISE', 'CALL', 'EVEN', 'MATCHES', 'OVER', 'RESET_CALL'].includes(side);
                return (
                  <button
                    key={side}
                    type="button"
                    onClick={() => { setSelectedSide(side); setIsDrawerOpen(true); }}
                    className={cn("min-h-12 rounded-xl px-3 py-2 text-white flex flex-col items-center justify-center", isUp ? "bg-[#2D7D34]" : "bg-[#C43D3D]")}
                  >
                    <span className="text-xs font-bold uppercase tracking-wider">{side.replaceAll('_', ' ')}</span>
                    <span className="text-[9px] opacity-90">{index === 0 ? "Open contract" : "Open contract"}</span>
                  </button>
                );
              })}
            </section>

          </div>
          </>
        )}

        {activeView === 'ORDERS' && (
          <div className="h-full flex flex-col bg-[#F8F4EF] animate-in fade-in duration-300">
            <div className="p-5 bg-white border-b border-[#E7E3E0] flex justify-between items-center">
              <div><h2 className="text-base font-bold text-[#191719]">Orders</h2><p className="mt-0.5 text-[10px] text-[#777477]">Contract activity · open and settled</p></div>
              <span className="text-xs font-semibold text-[#2D7D34] bg-[#2D7D34]/5 px-2.5 py-1 rounded-full">
                {rows.positions.length} open
              </span>
            </div>
            <div className="flex-grow overflow-y-auto no-scrollbar p-4 space-y-3">
              {closePositionError && <p role="alert" className="border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[10px] text-[#B42318]">{closePositionError}</p>}
              {rows.positions.length === 0 && rows.history.length === 0 && (
                <div className="py-20 text-center space-y-3 opacity-50">
                  <Activity className="w-12 h-12 mx-auto text-[#777477]" />
                  <p className="text-sm font-medium">{c(locale, "noContracts")}</p>
                </div>
              )}
              {rows.positions.map(pos => (
                <div key={pos.id} className="border-b border-[#E7E3E0] py-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-sm font-bold block">{pos.instrument}</span>
                      <span className="text-xs font-semibold text-[#2D7D34]">{pos.vector}</span>
                    </div>
                    <span className={cn("text-sm font-mono font-bold", pos.floating >= 0 ? "text-[#2D7D34]" : "text-[#C43D3D]")}>
                      {pos.floating >= 0 ? '+' : '-'}${Math.abs(pos.floating).toFixed(2)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs"><div><span className="text-[#777477] block">Executed at</span><b className="font-mono">{pos.entryTime ? new Date(pos.entryTime).toLocaleString() : "—"}</b></div><div><span className="text-[#777477] block">Contract term</span><b className="font-mono">{pos.unit === "ticks" ? String(pos.duration || 1) + " ticks" : String(pos.duration || 1) + (pos.unit === "s" ? " seconds" : pos.unit === "m" ? " minutes" : pos.unit === "h" ? " hours" : " days")}</b></div>
                    <div><span className="text-[#777477] block">{c(locale, "historyStake")}</span><b className="font-mono">${(pos.stake ?? 0).toFixed(2)}</b></div>
                    <div><span className="text-[#777477] block">{c(locale, "entry")}</span><b className="font-mono">{(pos.entryPrice ?? 0).toFixed(2)}</b></div>
                    <div><span className="text-[#777477] block">{pos.unit === "ticks" ? "Ticks remaining" : c(locale, "remaining")}</span><b className="font-mono">{pos.remaining}</b></div>
                  </div>
                  {onClosePosition ? (
                    <button onClick={() => handleClosePosition(pos.id)} disabled={closingPositionId !== null} className="w-full py-2.5 border border-[#E7E3E0] text-xs font-semibold text-[#C43D3D] hover:bg-[#C43D3D]/5 disabled:cursor-wait disabled:opacity-60">
                      {closingPositionId === pos.id ? "Closing…" : "Cash out early"}
                    </button>
                  ) : (
                    <p className="text-[10px] text-[#777477]">Settles automatically from Deriv ticks at contract expiry.</p>
                  )}
                </div>
              ))}
              {rows.history.length > 0 && <h3 className="pt-2 text-xs font-semibold text-[#777477]">{c(locale, "finished")}</h3>}
              {rows.history.map(h => (
                <div key={h.id} className="flex items-center justify-between border-b border-[#E7E3E0] py-3">
                  <div>
                    <span className="text-sm font-bold block">{h.instrument} · {h.vector}</span>
                    <span className="text-xs text-[#777477] font-mono">{(h.entryPrice ?? 0).toFixed(2)} → {(h.exitPrice ?? h.entryPrice ?? 0).toFixed(2)}</span><span className="mt-1 block text-[10px] text-[#777477]">Executed: {h.entryTime ? new Date(h.entryTime).toLocaleString() : "—"} · Settled: {h.exitTime ? new Date(h.exitTime).toLocaleString() : "—"}</span>
                  </div>
                  <span className={cn("text-sm font-mono font-bold", (h.pnl ?? 0) >= 0 ? "text-[#2D7D34]" : "text-[#C43D3D]")}>
                    {(h.pnl ?? 0) >= 0 ? '+' : '-'}${Math.abs(h.pnl ?? 0).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="box-border h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t border-[#E7E3E0] bg-white shrink-0 z-[100] dark:border-[#1E3044] dark:bg-[#101B28]">
        <MobileBottomNav embedded />
      </footer>

      <TradeParametersDrawer
        open={isDrawerOpen}
        title={`${c(locale, "execute")} ${activeInst.symbol}`}
        symbol={activeInst.symbol}
        side="TRADE"
        onClose={() => setIsDrawerOpen(false)}
      >
        <div className="h-full min-h-0 min-w-0 flex-1 overflow-hidden"><DerivedTradeControls instrument={activeInst} livePrice={lastTick?.price || null} balance={activeBalance} accountMode={accountMode} entryTick={lastTick?.tick} onExecute={handleLocalExecute} confirmationPresentation="dialog" selectedType={selectedType} onSelectedTypeChange={setSelectedType} initialSide={selectedSide} showTypeSelector={false} onAvailableTypesChange={setAvailableTradeTypes} /></div>
      </TradeParametersDrawer>

      {isMenuOpen && (
        <div role="dialog" aria-modal="true" aria-label="Workspace navigation" className="fixed inset-0 z-[600]">
          <div className="absolute inset-0 bg-[#191719]/45 backdrop-blur-xs" onClick={() => setIsMenuOpen(false)}></div>
          <div className="absolute left-0 top-0 bottom-0 w-[min(85vw,288px)] bg-white animate-in slide-in-from-left duration-200 dark:bg-[#101B28]">
            <AuthedSidebar isMobile onLinkClick={() => setIsMenuOpen(false)} onClose={() => setIsMenuOpen(false)} />
          </div>
        </div>
      )}

      <ProfileDropdown
        user={user}
        profile={profile}
        accountMode={accountMode}
        demoBalance={demoBalance}
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        onSelectMode={setAccountMode}
      />
    </div>
  );
}
