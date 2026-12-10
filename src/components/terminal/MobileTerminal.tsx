'use client';

/**
 * @fileOverview Institutional Mobile Terminal.
 * Mobile terminal with in-place Forex watchlist and four-item navigation.
 */

import { useAccountMode } from "@/app/lib/use-account-mode";
import ProfileAvatar from "@/components/layout/ProfileAvatar";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Globe,
  History,
  Star,
  ArrowLeftRight,
  User,
  Menu,
  X,
  Search,
  ChevronDown,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldCheck
} from 'lucide-react';
import { Instrument, AVAILABLE_INSTRUMENTS } from '@/app/lib/instruments';
import { useUser, useDoc, useFirestore } from '@/firebase';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';
import { cn } from '@/app/lib/utils';
import { MarketIcon } from '@/components/MarketIcon';
import { TradingViewChart } from './TradingViewChart';
import MobilePermissionAudit from '@/components/layout/MobilePermissionAudit';
import ExecutionTicket from './ExecutionTicket';
import TradeParametersDrawer from './TradeParametersDrawer';
import DigitStats from './DigitStats';
import ProfileDropdown from '@/components/layout/ProfileDropdown';
import AccountModeSelector from '@/components/layout/AccountModeSelector';
import MobileBottomNav from '@/components/layout/MobileBottomNav';
import NotificationCenter from '@/components/notifications/NotificationCenter';
import AuthedSidebar from '@/components/layout/AuthedSidebar';
import { Card } from '@/components/ui/card';
import { getTradingParams, fmtPrice } from '@/app/lib/trading-params';
import ForexWatchlistPanel from './ForexWatchlistPanel';

type MobileView = 'MARKETS' | 'CHART' | 'WATCHLIST' | 'POSITIONS';

interface MobileTerminalProps {
  activeInst: Instrument;
  onSelect: (inst: Instrument) => void;
  livePrices: Record<string, { price: number; percent: number; status?: 'Open' | 'Closed' | 'Stale' | 'Unavailable'; timestamp?: number }>;
  positions: any[];
  /** Called with the full order when the ticket is sent. */
  orders?: any[];
  onClosePosition?: (id: string) => void;
  onCancelOrder?: (id: string) => void;
  onExecute?: (params: any) => any;
  positionMonitorStatus?: string;
  positionMonitorTone?: string;
  onDismissPositionMonitor?: () => void;
}

export default function MobileTerminal({ activeInst, onSelect, livePrices, positions, orders = [], onClosePosition, onCancelOrder, onExecute, positionMonitorStatus, positionMonitorTone, onDismissPositionMonitor }: MobileTerminalProps) {
  const { user } = useUser();
  const db = useFirestore();
  const { formatNumber, t, locale } = useTranslation();
  const { data: profile } = useDoc<any>(db, user ? `users/${user.uid}` : null);

  const [activeView, setActiveView] = useState<MobileView>('CHART');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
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
  const [selectedCat, setSelectedCat] = useState("All");

  // Execution Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedSide, setSelectedSide] = useState<'BUY' | 'SELL'>('BUY');

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  const isDerived = activeInst.category === 'Synthetic Indices';
  const tp = getTradingParams(activeInst, livePrices[activeInst.symbol]?.price);

  const activeBalance = accountMode === 'REAL' ? (profile?.balance || 0) : demoBalance;

  const filteredInstruments = AVAILABLE_INSTRUMENTS.filter(i => {
    const catMatch = selectedCat === "All" || i.category === selectedCat;
    const searchMatch = i.symbol.toLowerCase().includes(search.toLowerCase()) ||
                        i.name.toLowerCase().includes(search.toLowerCase());
    return catMatch && searchMatch;
  });

  const openExecution = (side: 'BUY' | 'SELL') => {
    setSelectedSide(side);
    setIsDrawerOpen(true);
  };

  return (
    <div className="fixed inset-0 flex w-full min-w-0 flex-col overflow-hidden bg-white text-[#191719] z-[200]">
      <MobilePermissionAudit />
      {/* 1. MOBILE TOP BAR */}
      <header className="h-14 border-b border-[#E7E3E0] bg-white flex items-center justify-between gap-2 px-3 shrink-0 z-50 dark:border-[#1E3044] dark:bg-[#101B28]">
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
      {/* Compact terminal section switch */}
      <div className="grid grid-cols-4 border-b border-[#E7E3E0] bg-[#F7FBF8] px-2 py-1.5 gap-1 shrink-0 dark:border-[#1E3044] dark:bg-[#152334]">
        <button onClick={() => setActiveView('MARKETS')} className={cn("flex min-w-0 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors", activeView === 'MARKETS' ? "bg-[#F8F4EF] text-[#D95800]" : "text-[#777477]")}><Globe className="h-3.5 w-3.5" /><span>Markets</span></button>
        <button onClick={() => setActiveView('WATCHLIST')} className={cn("flex min-w-0 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors", activeView === 'WATCHLIST' ? "bg-[#F8F4EF] text-[#D95800]" : "text-[#777477]")}><Star className="h-3.5 w-3.5" /><span>Watchlist</span></button>
        <button onClick={() => setActiveView('CHART')} className={cn("flex min-w-0 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors", activeView === 'CHART' ? "bg-[#F8F4EF] text-[#D95800]" : "text-[#777477]")}><ArrowLeftRight className="h-3.5 w-3.5" /><span>Trade</span></button>
        <button onClick={() => setActiveView('POSITIONS')} className={cn("flex min-w-0 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors", activeView === 'POSITIONS' ? "bg-[#F8F4EF] text-[#D95800]" : "text-[#777477]")}><History className="h-3.5 w-3.5" /><span>Positions</span></button>
      </div>
      {positionMonitorStatus && <div role="status" className={cn("mx-3 mt-2 flex items-start gap-2 rounded-lg border px-3 py-2 text-[10px] font-semibold", positionMonitorTone)}>
        <span className="min-w-0 flex-1">{positionMonitorStatus}</span>
        <button type="button" aria-label="Dismiss position monitoring notice" onClick={onDismissPositionMonitor} className="shrink-0 rounded p-0.5 hover:bg-black/5"><X className="h-3.5 w-3.5" /></button>
      </div>}

      {/* 2. MAIN VIEW AREA */}
      <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[#F8F4EF] overscroll-contain">
        {/* Markets View */}
        {activeView === 'MARKETS' && (
          <div className="h-full flex flex-col bg-[#F8F4EF] animate-in fade-in duration-300">
            <div className="p-4 bg-white border-b border-[#E7E3E0] space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777477]" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder={c(locale, "searchRegistry")}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#F8F4EF] border border-[#E7E3E0] text-sm focus:outline-none rounded-xl"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {["All", "Crypto", "Forex", "Indices"].map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCat(cat)}
                    className={cn(
                      "px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest border transition-all whitespace-nowrap rounded-lg",
                      selectedCat === cat ? "bg-[#2D7D34] text-white border-[#2D7D34]" : "bg-white text-[#777477] border-[#E7E3E0]"
                    )}
                  >
                    {cat}
                  </button>
                ))}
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
                    <MarketIcon symbol={inst.symbol} size="sm" />
                    <div className="text-left">
                      <span className="text-xs font-mono font-bold block uppercase">{inst.symbol}</span>
                      <span className="text-[9px] text-[#777477] uppercase block">{inst.name}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-bold block">
                      {livePrices[inst.symbol]?.status === "Closed" ? "Closed" : (livePrices[inst.symbol]?.price || 0) > 0 ? livePrices[inst.symbol].price.toLocaleString(undefined, { minimumFractionDigits: 2 }) : livePrices[inst.symbol]?.status === "Stale" ? "Stale" : "—"}
                    </span>
                    <span className={cn(
                      "text-[9px] font-bold",
                      (livePrices[inst.symbol]?.percent || 0) >= 0 ? "text-[#2D7D34]" : "text-[#C43D3D]"
                    )}>
                      {livePrices[inst.symbol]?.status === "Open" && livePrices[inst.symbol]?.percent !== undefined ? (livePrices[inst.symbol].percent >= 0 ? '+' : '') + livePrices[inst.symbol].percent + '%' : "—"}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeView === 'WATCHLIST' && <ForexWatchlistPanel instruments={AVAILABLE_INSTRUMENTS} livePrices={livePrices} onSelect={(instrument) => { onSelect(instrument); setActiveView('CHART'); }} />}

        {/* Chart View */}
        {activeView === 'CHART' && (
          <div className="flex h-full min-h-0 w-full min-w-0 flex-col bg-white relative animate-in fade-in duration-300 touch-pan-y">
            <div className="min-h-0 flex-1 overflow-hidden">
              <TradingViewChart symbol={activeInst.symbol} />
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[#E7E3E0] bg-white p-3 shrink-0">
              <button type="button" onClick={() => openExecution('BUY')} className="min-h-12 rounded-xl bg-[#2D7D34] px-3 py-2 text-white flex flex-col items-center justify-center">
                <span className="text-xs font-bold uppercase tracking-wider">BUY</span>
                <span className="text-[10px] font-mono">{tp ? fmtPrice(tp.ask, tp.decimals) : '—'}</span>
              </button>
              <button type="button" onClick={() => openExecution('SELL')} className="min-h-12 rounded-xl bg-[#C43D3D] px-3 py-2 text-white flex flex-col items-center justify-center">
                <span className="text-xs font-bold uppercase tracking-wider">SELL</span>
                <span className="text-[10px] font-mono">{tp ? fmtPrice(tp.bid, tp.decimals) : '—'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Positions View */}
        {activeView === 'POSITIONS' && (
          <div className="h-full flex flex-col bg-[#F8F4EF] animate-in fade-in duration-300">
            <div className="p-6 bg-white border-b border-[#E7E3E0] flex justify-between items-center">
              <h2 className="text-sm font-bold uppercase tracking-widest text-[#191719]">{c(locale, "liveExposure")}</h2>
              <span className="text-[10px] font-bold text-[#777477] uppercase bg-[#F8F4EF] px-2.5 py-1 border border-[#E7E3E0] rounded-lg">
                {positions.length + orders.length} Active
              </span>
            </div>
            <div className="flex-grow overflow-y-auto no-scrollbar p-4 space-y-3 overscroll-contain">
              {positions.length === 0 ? (
                <div className="py-20 text-center space-y-4 opacity-30 grayscale">
                   <History className="w-12 h-12 mx-auto text-[#777477]" />
                   <p className="text-[10px] font-bold uppercase tracking-[0.2em]">{c(locale, "registryClear")}</p>
                </div>
              ) : (
                positions.map(pos => (
                  <Card key={pos.id} className="p-4 bg-white border-[#E7E3E0] space-y-4 shadow-sm rounded-xl">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-2">
                        <MarketIcon symbol={pos.instrument} size="sm" />
                        <div>
                          <span className="text-xs font-mono font-bold block">{pos.instrument}</span>
                          <span className={cn(
                            "text-[8px] font-bold uppercase",
                            pos.vector === 'BUY' ? "text-[#2D7D34]" : "text-[#C43D3D]"
                          )}>{pos.vector} CONTRACT</span>
                        </div>
                      </div>
                      <span className="text-[9px] font-mono text-[#777477] uppercase">ID: {pos.id.slice(0,8)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 border-t border-[#F8F4EF] pt-4">
                      <div>
                        <span className="text-[8px] font-bold text-[#777477] uppercase block">{c(locale, "entry")}</span>
                        <span className="text-[10px] font-mono font-bold">${pos.entryPrice.toLocaleString()}</span>
                        {(pos.sl || pos.tp) && (
                          <span className="text-[9px] text-[#777477] block mt-1">{pos.sl ? `SL ${pos.sl}` : ''}{pos.sl && pos.tp ? ' · ' : ''}{pos.tp ? `TP ${pos.tp}` : ''}</span>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="text-[8px] font-bold text-[#777477] uppercase block">{c(locale, "historyStake")}</span>
                        <span className="text-[10px] font-mono font-bold text-[#191719]">${pos.stake.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#F8F4EF] pt-3">
                      <span className={cn("text-xs font-mono font-bold", (pos.floating ?? 0) >= 0 ? "text-[#2D7D34]" : "text-[#C43D3D]")}>
                        {(pos.floating ?? 0) >= 0 ? '+' : '-'}${Math.abs(pos.floating ?? 0).toFixed(2)}
                      </span>
                      {pos.remaining && <span className="text-[10px] text-[#777477]">Ends in {pos.remaining}</span>}
                      <button onClick={() => onClosePosition?.(pos.id)} className="px-3 py-1.5 border border-[#E7E3E0] text-[10px] font-bold uppercase text-[#C43D3D] rounded-lg">
                        {c(locale, "close")}
                      </button>
                    </div>
                  </Card>
                ))
              )}
              {orders.length > 0 && <h3 className="pt-2 text-[10px] font-bold uppercase tracking-widest text-[#777477]">{c(locale, "waitingOrders")}</h3>}
              {orders.map(o => (
                <Card key={o.id} className="p-4 bg-white border-[#E7E3E0] flex items-center justify-between shadow-sm rounded-xl">
                  <div>
                    <span className="text-xs font-mono font-bold block">{o.instrument}</span>
                    <span className="text-[10px] text-[#777477]">{o.orderType} {o.vector} at {(o.limitPrice ?? o.entryPrice).toLocaleString()}</span>
                  </div>
                  <button onClick={() => onCancelOrder?.(o.id)} className="px-3 py-1.5 border border-[#E7E3E0] text-[10px] font-bold uppercase text-[#C43D3D] rounded-lg">
                    {c(locale, "cancelAction")}
                  </button>
                </Card>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Fixed 5-item Mobile Bottom Navigation */}
      <footer className="box-border h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t border-[#E7E3E0] bg-white shrink-0 z-[100] dark:border-[#1E3044] dark:bg-[#101B28]">
        <MobileBottomNav embedded />
      </footer>

      {/* Shared trade parameters drawer */}
      <TradeParametersDrawer
        open={isDrawerOpen}
        title={`${selectedSide === 'BUY' ? 'Buy' : 'Sell'} ${activeInst.symbol}`}
        symbol={activeInst.symbol}
        side={selectedSide}
        onClose={() => setIsDrawerOpen(false)}
      >
        <div className="h-full min-h-0 min-w-0 flex-1 overflow-hidden">
        <ExecutionTicket
          instrument={activeInst}
          livePrice={livePrices[activeInst.symbol]?.price}
          marketStatus={livePrices[activeInst.symbol]?.status}
          balance={activeBalance}
          initialSide={selectedSide}
          onExecute={async (p) => {
            const res = await onExecute?.(p);
            if (res && res.ok === false) return res;
            setIsDrawerOpen(false);
            setActiveView('POSITIONS');
            return res;
          }}
          accountMode={accountMode}
          confirmationPresentation="dialog"
        />
        </div>
      </TradeParametersDrawer>

      {/* 5. SIDEBAR MENU */}
      {isMenuOpen && (
        <div role="dialog" aria-modal="true" aria-label="Workspace navigation" className="fixed inset-0 z-[1000]">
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
