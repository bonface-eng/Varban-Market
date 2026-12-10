'use client';

import AppSelect from '@/components/ui/app-select';

/**
 * @fileOverview Institutional Multi-Asset Trading Terminal.
 * Dedicated workspace for Forex, Crypto and Equities.
 */

import { useAccountMode } from "@/app/lib/use-account-mode";
import { useState, useEffect, Suspense, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Menu,
  ChevronDown,
  Clock as ClockIcon,
  MousePointer2,
  Layout,
  Globe,
  BarChart2,
  X
} from "lucide-react";
import { AVAILABLE_INSTRUMENTS, Instrument } from "@/app/lib/instruments";
import { fetchLivePrice, isFreshQuote } from "@/app/lib/market-service";
import { usePositions } from "@/app/lib/use-positions";
import { useTradeEngine } from "@/app/lib/use-trade-engine";
import { placeTrade, closeTrade, cancelOrder, toPositionRows, toHistoryRows, Position } from "@/app/lib/trades";
import { placeLiveTrade, closeLiveTrade, newIdempotencyKey } from '@/app/lib/live-trading';
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { clientCopy as c } from "@/app/lib/client-copy";
import { cn } from "@/app/lib/utils";
import { LANGUAGE_LABELS, LocaleCode, LANGUAGE_FLAGS, LANGUAGE_INITIALS } from "@/app/lib/i18n-dictionary";

// Terminal Components
import AuthedSidebar from "@/components/layout/AuthedSidebar";
import ProfileDropdown from "@/components/layout/ProfileDropdown";
import ProfileAvatar from "@/components/layout/ProfileAvatar";
import { TradingViewChart } from "@/components/terminal/TradingViewChart";
import MarketSelector from "@/components/terminal/MarketSelector";
import ExecutionTicket from "@/components/terminal/ExecutionTicket";
import PortfolioManager from "@/components/terminal/PortfolioManager";
import MobileTerminal from "@/components/terminal/MobileTerminal";
import LoadingOverlay from "@/components/shared/LoadingOverlay";
import { useAutomationEngine } from "@/app/lib/automations/use-automation-engine";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

function TerminalContent() {
  const searchParams = useSearchParams();
  const symbolParam = searchParams.get('symbol');
  const { user, db, profile, mode: accountMode, setMode: setAccountMode, balance, demoBalance } = useAccountMode();
  const { formatNumber, locale, setLocale } = useTranslation();

  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeRightTab, setActiveRightTab] = useState<'TRADE' | 'STATS'>('TRADE');
  // null until we know the screen size, so the desktop layout never flashes up on a phone
  const [isMobileViewport, setIsMobileViewport] = useState<boolean | null>(null);

  const [currentTime, setCurrentTime] = useState("");
  const activeTimezone = profile?.preferences?.timezone || "UTC+0";

  // Filter out synthetic markets from the standard terminal
  const standardInstruments = useMemo(() =>
    AVAILABLE_INSTRUMENTS.filter(i => i.category !== 'Synthetic Indices' && i.executionEnabled !== false)
  , []);

  const [activeInst, setActiveInst] = useState<Instrument>(() => {
    if (symbolParam) {
      const found = standardInstruments.find(i => i.symbol === symbolParam);
      if (found) return found;
    }
    return standardInstruments[0]; // BTC/USD is primary
  });

  const [marketData, setMarketData] = useState<Record<string, { price: number; percent: number; timestamp: number; status: 'Open' | 'Closed' | 'Stale' | 'Unavailable' }>>({});
  const [ticketReferencePrice, setTicketReferencePrice] = useState<number | null>(null);
  const { open: allOpen, pending, closed: allClosed } = usePositions(accountMode);
  // Derived contracts live in the Derived Hub, not here.
  const open = allOpen.filter(p => p.kind !== 'DERIVED');
  const closed = allClosed.filter(p => p.kind !== 'DERIVED');
  const tradeMonitor = useTradeEngine(db, user?.uid, open, pending);
  const monitorLabel = tradeMonitor.status === 'monitoring' ? 'Position monitoring active' : tradeMonitor.status === 'backgrounded' ? 'Tab in background · monitoring may be throttled' : tradeMonitor.status === 'stale' ? 'Market quote stale · exits delayed' : tradeMonitor.status === 'unavailable' ? 'Market quote unavailable · exits paused' : tradeMonitor.status === 'checking' ? 'Checking market quotes…' : 'No positions to monitor';
  const monitorTone = tradeMonitor.status === 'monitoring' ? 'text-[#F36B0B] bg-[#EAF7EB] border-[#ABEFC6]' : tradeMonitor.status === 'stale' || tradeMonitor.status === 'unavailable' ? 'text-[#B42318] bg-[#FEF3F2] border-[#FECDCA]' : 'text-[#191719] bg-white border-[#E7E3E0]';
  const [showMonitorNotice, setShowMonitorNotice] = useState(true);
  useEffect(() => {
    if (tradeMonitor.status === 'idle') { setShowMonitorNotice(false); return; }
    setShowMonitorNotice(true);
    const timeout = window.setTimeout(() => setShowMonitorNotice(false), 8_000);
    return () => window.clearTimeout(timeout);
  }, [tradeMonitor.status]);

  useEffect(() => {
    const handleResize = () => setIsMobileViewport(window.innerWidth < 1280);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      let offset = 0;
      if (activeTimezone === "UTC-8") offset = -8;
      else if (activeTimezone === "UTC-5") offset = -5;
      else if (activeTimezone === "UTC+1") offset = 1;
      else if (activeTimezone === "UTC+8") offset = 8;
      const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
      const nd = new Date(utc + (3600000 * offset));
      setCurrentTime(nd.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [activeTimezone]);

  useEffect(() => {
    setTicketReferencePrice(null);
  }, [activeInst.symbol, accountMode]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const data = await fetchLivePrice(activeInst.symbol);
        if (!active) return;

        // Never zero out the price if the API returns a valid numeric value, even if "stale".
        if (data && data.price > 0) {
          setMarketData(prev => ({
            ...prev,
            [activeInst.symbol]: {
              price: data.price,
              percent: data.changePercent,
              timestamp: data.timestamp,
              status: String(data.status || '').toLowerCase() === 'closed' ? 'Closed' : isFreshQuote(data) ? 'Open' : 'Stale'
            }
          }));
        } else {
          setMarketData(prev => {
            const previous = prev[activeInst.symbol];
            return {
              ...prev,
              [activeInst.symbol]: {
                price: previous?.price || 0,
                percent: previous?.percent || 0,
                timestamp: previous?.timestamp || 0,
                status: 'Unavailable'
              }
            };
          });
        }
      } catch (err) {}
    };
    poll();
    const interval = setInterval(poll, 4000);
    return () => { active = false; clearInterval(interval); };
  }, [activeInst.symbol]);

  const handleExecution = async (params: any) => {
    const live = marketData[activeInst.symbol];
    if (accountMode === 'REAL') {
      const entry = params.entryPrice ?? live?.price;
      return placeLiveTrade(user, {
        symbol: params.symbol,
        side: params.side,
        stake: params.amount,
        leverage: params.leverage || 1,
        expectedPrice: entry,
        quoteId: params.quoteId,
        mode: params.mode || 'SPOT',
        orderType: params.orderType || 'MARKET',
        limitPrice: params.limitPrice,
        duration: params.duration,
        stopLoss: params.sl,
        takeProfit: params.tp,
        automationId: params.automationId,
        strategyId: params.strategyId,
        signal: params.signal,
        signalPrice: params.signalPrice,
      }, params.idempotencyKey || newIdempotencyKey());
    }
    if (!live || live.price <= 0) return { ok: false, error: 'The market quote is currently unavailable. Please try again in a moment.' };
    const entry = params.entryPrice ?? live.price;
    return placeTrade(db, user?.uid, accountMode, { ...params, entryPrice: entry });
  };

  useAutomationEngine({
    marketType: 'standard',
    symbol: activeInst.symbol,
    price: marketData[activeInst.symbol]?.price || undefined,
    accountMode,
    execute: async (signal, automation, price) => {
      const stake = Number(automation.stake);
      const sl = Number(automation.stopLossPercent || 0) > 0 ? price * (signal === 'BUY' ? 1 - Number(automation.stopLossPercent) / 100 : 1 + Number(automation.stopLossPercent) / 100) : undefined;
      const tp = Number(automation.takeProfitPercent || 0) > 0 ? price * (signal === 'BUY' ? 1 + Number(automation.takeProfitPercent) / 100 : 1 - Number(automation.takeProfitPercent) / 100) : undefined;
      if (accountMode === 'REAL') {
        return placeLiveTrade(user, {
          symbol: automation.symbol || activeInst.symbol,
          side: signal,
          stake,
          leverage: 1,
          expectedPrice: price,
          mode: 'SPOT',
          orderType: 'MARKET',
          stopLoss: sl,
          takeProfit: tp,
          automationId: automation.id,
          strategyId: automation.strategyId,
          signal,
          signalPrice: price,
        }, newIdempotencyKey());
      }
      return placeTrade(db, user?.uid, 'DEMO', {
        symbol: automation.symbol || activeInst.symbol,
        side: signal,
        mode: 'SPOT',
        orderType: 'MARKET',
        amount: stake,
        entryPrice: price,
        leverage: 1,
        positionSize: stake,
        automationId: automation.id,
        sl,
        tp,
      });
    },
  });

  const handleClose = (id: string) => {
    const pos = open.find(p => p.id === id);
    if (pos && !pos.isDemo) { void closeLiveTrade(user, pos.id); return; }
    const quote = marketData[pos?.instrument || ''];
    const price = quote?.price || undefined;
    if (pos && price) closeTrade(db, user?.uid, pos, price, 'Closed by you');
  };
  const handleCancel = (id: string) => {
    const pos = pending.find(p => p.id === id);
    if (pos && !pos.isDemo) { void closeLiveTrade(user, pos.id); return; }
    if (pos) cancelOrder(db, user?.uid, pos);
  };


  const positionRows = toPositionRows(open, (s) => { const quote = marketData[s]; return (quote?.price || 0) > 0 ? quote.price : undefined; });
  const historyRows = toHistoryRows(closed);

  if (isMobileViewport === null) {
    return <LoadingOverlay message="Opening the terminal" />;
  }

  if (isMobileViewport) {
    return (
      <>
      <MobileTerminal
        activeInst={activeInst}
        onSelect={setActiveInst}
        livePrices={marketData}
        positions={positionRows}
        orders={pending}
        onClosePosition={handleClose}
        onCancelOrder={handleCancel}
        onExecute={handleExecution}
        positionMonitorStatus={showMonitorNotice && tradeMonitor.status !== 'idle' ? `${monitorLabel}${tradeMonitor.unhealthySymbols.length ? ` · ${tradeMonitor.unhealthySymbols.join(', ')}` : ''}` : undefined}
        onDismissPositionMonitor={() => setShowMonitorNotice(false)}
        positionMonitorTone={monitorTone}
      />

      </>
    );
  }

  return (
    <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-white text-[#191719]">
      <header className="h-16 border-b border-[#E7E3E0] bg-white flex items-center justify-between shrink-0 z-[100] px-4">
        <div className="flex items-center space-x-3.5">
          <button onClick={() => setIsMobileMenuOpen(true)} className="rounded-lg p-1.5 xl:hidden text-[#191719] hover:bg-[#F8F4EF]"><Menu className="w-5 h-5" /></button>
          <Link href="/client/dashboard" className="shrink-0">
            <Image src="/assets/sgm-icon.svg" alt="SGM" width={26} height={26} className="h-[26px] w-[26px] object-contain" priority />
          </Link>
          <div className="h-6 w-px bg-[#E7E3E0]"></div>
          <span className="hidden md:block text-sm font-semibold text-[#191719] whitespace-nowrap">{m(locale, "standardTerminal")}</span>
          <div className="h-6 w-px bg-[#E7E3E0] hidden md:block"></div>

          <Link href="/client/automations?tab=backtest" className="hidden md:inline-flex shrink-0 items-center rounded-lg border border-[#E7E3E0] px-3 py-1.5 text-xs font-medium text-[#191719] hover:border-[#F36B0B] hover:bg-[#F2FAF3] hover:text-[#D95800]">{c(locale, "backtestStrategies")}</Link>
          <div className="hidden lg:flex items-center space-x-6 px-3">
            <div className="flex flex-col">
              <span className="text-[11px] text-[#777477] font-medium">{m(locale, "livePrice")}</span>
              <span className={cn("text-xs font-mono font-bold transition-colors", (marketData[activeInst.symbol]?.percent || 0) >= 0 ? "text-[#D95800]" : "text-[#DC2626]")}>
                {(ticketReferencePrice || marketData[activeInst.symbol]?.price || 0) > 0 ? (ticketReferencePrice || marketData[activeInst.symbol].price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 5 }) : 'Waiting for feed...'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="hidden xl:flex items-center bg-[#F7FBF8] border border-[#E7E3E0] py-1 px-3 space-x-3 rounded-xl">
            <div className="relative flex items-center justify-center min-w-[96px]">
              <ClockIcon className="w-3.5 h-3.5 text-[#F36B0B] mr-1.5" />
              <div className="relative flex items-center justify-center">
                <span className="text-xs font-mono font-semibold text-[#191719] tabular-nums mr-1">{currentTime}</span>
                <AppSelect
                  value={activeTimezone}
                  onChange={async (e) => {
                    if (user && db) {
                      const { doc, setDoc } = await import('firebase/firestore');
                      await setDoc(doc(db, "users", user.uid), {
                        preferences: { timezone: e.target.value }
                      }, { merge: true });
                    }
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                >
                  <option value="UTC-8">UTC -08:00 (PT)</option>
                  <option value="UTC-5">UTC -05:00 (ET)</option>
                  <option value="UTC+0">UTC +00:00 (GMT)</option>
                  <option value="UTC+1">UTC +01:00 (CET)</option>
                  <option value="UTC+8">UTC +08:00 (HKT)</option>
                </AppSelect>
                <ChevronDown className="w-2.5 h-2.5 text-[#777477]" />
              </div>
            </div>

            <div className="w-px h-4 bg-[#E7E3E0]"></div>

            <div className="relative flex items-center justify-center min-w-[64px]">
              <div className="w-4 h-3 overflow-hidden rounded-xs mr-1.5 shrink-0 border border-black/10">
                <img
                  src={`https://flagcdn.com/w40/${LANGUAGE_FLAGS[locale]}.png`}
                  alt={locale}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="relative flex items-center justify-center">
                <span className="text-[11px] font-semibold uppercase text-[#191719] mr-1">
                  {LANGUAGE_INITIALS[locale]}
                </span>
                <AppSelect
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as LocaleCode)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                >
                  {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </AppSelect>
                <ChevronDown className="w-2.5 h-2.5 text-[#777477]" />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsProfileDropdownOpen(v => !v)}
            className="flex items-center gap-2.5 rounded-xl border border-[#E7E3E0] bg-white px-3 py-1.5 text-left transition hover:border-[#B9E2BD] hover:bg-[#F7FBF8]"
          >
            <span className="hidden rounded-md bg-[#F8F4EF] px-2 py-0.5 text-[10px] font-semibold text-[#64748B] sm:inline">USD</span>
            <div>
              <span className="block text-[11px] font-medium leading-tight text-[#777477]">{accountMode === 'REAL' ? 'Live' : 'Demo'}</span>
              <span className="block text-xs font-bold leading-tight text-[#191719] tabular-nums">
                ${formatNumber(balance, { minimumFractionDigits: 2 })}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-[#777477]" />
          </button>

          <button
            data-profile-trigger
            aria-label="Account menu"
            onClick={() => setIsProfileDropdownOpen(v => !v)}
            className="w-9 h-9 rounded-full bg-[#F36B0B] hover:bg-[#D95800] text-white flex items-center justify-center font-semibold text-xs overflow-hidden transition-colors"
          >
            <ProfileAvatar user={user} profile={profile} className="h-full w-full rounded-full object-cover" />
          </button>

          <ProfileDropdown
            user={user}
            profile={profile}
            accountMode={accountMode}
            demoBalance={demoBalance}
            isOpen={isProfileDropdownOpen}
            onClose={() => setIsProfileDropdownOpen(false)}
            onSelectMode={setAccountMode}
          />
        </div>
      </header>
      {showMonitorNotice && tradeMonitor.status !== 'idle' && <div role="status" className={cn('mx-4 mt-2 flex max-w-full items-start gap-2 rounded-lg border px-3 py-2 text-[10px] font-semibold', monitorTone)}><span className="min-w-0 flex-1">{monitorLabel}{tradeMonitor.unhealthySymbols.length ? ` · ${tradeMonitor.unhealthySymbols.join(', ')}` : ''}{tradeMonitor.lastUpdatedAt ? ` · Updated ${new Date(tradeMonitor.lastUpdatedAt).toLocaleTimeString()}` : ''}</span><button type="button" aria-label="Dismiss position monitoring notice" onClick={() => setShowMonitorNotice(false)} className="shrink-0 rounded p-0.5 hover:bg-black/5"><X className="h-3.5 w-3.5" /></button></div>}

      <div className="flex min-h-0 flex-1 overflow-hidden relative">
        <div className="group/sidebar relative z-30 hidden xl:block h-full w-16 shrink-0 overflow-hidden transition-[width] duration-300 ease-out hover:w-64 focus-within:w-64">
          <AuthedSidebar className="h-full w-full" />
        </div>
        <main className="flex min-w-0 flex-1 overflow-hidden">
          <ResizablePanelGroup direction="horizontal" className="flex-grow overflow-hidden">
            <ResizablePanel defaultSize={75} minSize={40}>
              <ResizablePanelGroup direction="vertical">
                <ResizablePanel defaultSize={70} minSize={30}>
                  <div className="h-full w-full bg-[#F8F4EF] relative">
                    <div className="absolute left-3 top-3 z-[80] rounded-xl border border-[#E7E3E0] bg-white/95 px-3 shadow-sm"><MarketSelector activeSymbol={activeInst.symbol} onSelect={setActiveInst} livePrices={marketData} /></div>
                    <TradingViewChart symbol={activeInst.symbol} referencePrice={ticketReferencePrice ?? marketData[activeInst.symbol]?.price ?? null} />
                  </div>
                </ResizablePanel>
                <ResizableHandle withHandle />
                <ResizablePanel defaultSize={30} minSize={10}>
                  <div className="h-full w-full flex flex-col shrink-0 relative">
                    <PortfolioManager
                      positions={positionRows}
                      orders={pending}
                      history={historyRows}
                      onClosePosition={handleClose}
                      onCancelOrder={handleCancel}
                    />
                  </div>
                </ResizablePanel>
              </ResizablePanelGroup>
            </ResizablePanel>

            <ResizableHandle withHandle />

            <ResizablePanel defaultSize={25} minSize={20}>
              <div className="h-full w-full border-l border-[#E7E3E0] bg-white flex flex-col overflow-hidden">
                <div className="flex border-b border-[#E7E3E0] shrink-0">
                   {[
                     { id: 'TRADE', label: 'Order Ticket', icon: MousePointer2 },
                     { id: 'STATS', label: 'Market Data', icon: Layout }
                   ].map(tab => (
                     <button
                      key={tab.id}
                      onClick={() => setActiveRightTab(tab.id as any)}
                      className={cn(
                        "flex-1 py-3 text-[8px] font-bold uppercase tracking-widest border-b-2 transition-all flex flex-col items-center gap-1",
                        activeRightTab === tab.id ? "border-[#F36B0B] text-[#F36B0B] bg-[#F36B0B]/5" : "border-transparent text-[#777477] hover:bg-[#F8F4EF]"
                      )}
                     >
                       <tab.icon className="w-3.5 h-3.5" />
                       <span>{tab.label}</span>
                     </button>
                   ))}
                </div>

                <div className="flex-grow overflow-y-auto no-scrollbar">
                   {activeRightTab === 'TRADE' ? (
                      <ExecutionTicket
                        instrument={activeInst}
                        livePrice={marketData[activeInst.symbol]?.price}
                        marketStatus={marketData[activeInst.symbol]?.status}
                        balance={balance}
                        onExecute={handleExecution}
                        accountMode={accountMode}
                        confirmationPresentation="sidebar"
                        onReferencePriceChange={setTicketReferencePrice}
                        showDualSideButtons
                      />
                   ) : (
                      <div className="p-6 space-y-6">
                         <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#191719] border-b border-[#F8F4EF] pb-2">{m(locale, "technicalAnalysis")}</h3>
                         <div className="p-4 bg-[#F8F4EF] border border-[#E7E3E0] text-[9px] uppercase font-bold text-[#777477]">
                            Live market telemetry is synchronized with the Skydale market feed.
                         </div>
                      </div>
                   )}
                </div>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </main>
      </div>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[400] xl:hidden">
          <div className="absolute inset-0 bg-[#191719]/60 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className="absolute left-0 top-0 bottom-0 w-[280px] bg-white animate-in slide-in-from-left duration-300">
            <AuthedSidebar isMobile onLinkClick={() => setIsMobileMenuOpen(false)} />
          </div>
        </div>
      )}

    </div>
  );
}

export default function TerminalWorkspace() {
  return (
    <Suspense fallback={<LoadingOverlay message="Synchronizing High-Speed Trading Node" />}>
      <TerminalContent />
    </Suspense>
  );
}
