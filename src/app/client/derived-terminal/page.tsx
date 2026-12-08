'use client';

import AppSelect from '@/components/ui/app-select';

/**
 * @fileOverview Institutional Derived Markets Terminal (Institutional White).
 * Optimized: Removed bottom terminal to allow chart full vertical expansion.
 */

import { useAccountMode } from "@/app/lib/use-account-mode";
import { useState, useEffect, Suspense, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { 
  Menu, 
  BarChart2,
  FilePenLine
} from "lucide-react";
import { AVAILABLE_INSTRUMENTS, Instrument } from "@/app/lib/instruments";
import { useUser, useDoc, useFirestore } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { cn } from "@/app/lib/utils";
import { useSyntheticFeed } from "@/app/lib/synthetic/use-synthetic-feed";
import { useDerivedLedger, toLedgerRows, toContractLines } from "@/app/lib/synthetic/use-derived-ledger";
import { LANGUAGE_LABELS, LocaleCode, LANGUAGE_INITIALS, LANGUAGE_FLAGS } from "@/app/lib/i18n-dictionary";
import { clientCopy as c } from "@/app/lib/client-copy";
import { useAutomationEngine } from "@/app/lib/automations/use-automation-engine";
import { buildDerivedAutomationOrder } from "@/app/lib/synthetic/algorithms/derived-automation-adapter";
import { DEFAULT_DERIVED_CHART_APPEARANCE } from "@/app/lib/derived-chart-appearance";
import type { DerivedChartAppearance } from "@/app/lib/derived-chart-appearance";

// Components
import AuthedSidebar from "@/components/layout/AuthedSidebar";
import MarketSidebar from "@/components/terminal/MarketSidebar";
import ProfileDropdown from "@/components/layout/ProfileDropdown";
import ProfileAvatar from "@/components/layout/ProfileAvatar";
import SyntheticChart from "@/components/terminal/SyntheticChart";
import DerivedTradeControls from "@/components/terminal/DerivedTradeControls";
import DigitStats from "@/components/terminal/DigitStats";
import LoadingOverlay from "@/components/shared/LoadingOverlay";
import MobileDerivedTerminal from "@/components/terminal/MobileDerivedTerminal";
import PageTutorial, { TutorialStep } from "@/components/shared/PageTutorial";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

type RightTab = 'TRADE' | 'STATS';

function contractDateTime(value?: number) {
  if (!value || !Number.isFinite(Number(value))) return "Execution time unavailable";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "medium", hour12: false }).format(new Date(Number(value)));
}
function contractTerm(item: any) {
  const duration = Math.max(1, Number(item.duration || 1));
  const unit = item.unit || "ticks";
  return unit === "ticks" ? duration + " ticks · tick-based" : duration + (unit === "s" ? " seconds · time-based" : unit === "m" ? " minutes · time-based" : unit === "h" ? " hours · time-based" : " days · time-based");
}

function DerivedTerminalContent() {
  const searchParams = useSearchParams();
  const symbolParam = searchParams.get('symbol');
  const { user, profile, mode: accountMode, setMode: setAccountMode, balance, demoBalance } = useAccountMode();
  const db = useFirestore();
  const { formatNumber, locale, setLocale } = useTranslation();

  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeRightTab, setActiveRightTab] = useState<RightTab>('TRADE');
  const [isMobileViewport, setIsMobileViewport] = useState<boolean | null>(null);
  const [chartAppearance, setChartAppearance] = useState<DerivedChartAppearance>(DEFAULT_DERIVED_CHART_APPEARANCE);

  const activeTimezone = profile?.preferences?.timezone || "UTC+0";

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadAppearance = async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/derived/chart-appearance", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (active && typeof data.enabled === "boolean" && typeof data.designId === "string") {
          setChartAppearance({ enabled: data.enabled, designId: data.designId });
        }
      } catch { /* Keep the default chart presentation if settings are unavailable. */ }
    };
    void loadAppearance();
    return () => { active = false; };
  }, [user]);

  const demoDerivedInstruments = useMemo(() =>
    AVAILABLE_INSTRUMENTS.filter(i => i.category === 'Synthetic Indices')
  , []);
  const [derivCatalogue, setDerivCatalogue] = useState<Instrument[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const derivedInstruments = accountMode === "REAL" ? derivCatalogue : demoDerivedInstruments;

  const [activeInst, setActiveInst] = useState<Instrument>(() => {
    if (symbolParam) {
      const found = demoDerivedInstruments.find(i => i.symbol === symbolParam);
      if (found) return found;
    }
    return demoDerivedInstruments[0];
  });

  useEffect(() => {
    if (accountMode !== "REAL" || !user) {
      setCatalogueLoading(false);
      return;
    }
    let active = true;
    setCatalogueLoading(true);
    const load = async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/derived/catalogue", {
          headers: { Authorization: "Bearer " + token }, cache: "no-store",
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.source !== "DERIV" || !Array.isArray(data.symbols)) throw new Error("Deriv catalogue unavailable");
        const instruments: Instrument[] = data.symbols.map((item: any) => ({
          symbol: String(item.symbol),
          name: String(item.name || item.symbol),
          category: "Synthetic Indices",
          status: item.exchangeIsOpen && !item.tradingSuspended ? "Open" : "Closed",
          marketType: "Deriv Synthetic Index",
          minStake: 1,
          maxStake: 1_000_000,
          durationOptions: [],
          settlementMethod: "Deriv-authoritative tick/time settlement",
        }));
        if (active) {
          setDerivCatalogue(instruments);
          if (instruments.length) setActiveInst(current => instruments.find(i => i.symbol === current.symbol) || instruments[0]);
        }
      } catch {
        if (active) setDerivCatalogue([]);
      } finally {
        if (active) setCatalogueLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [accountMode, user]);

  useEffect(() => {
    if (accountMode === "DEMO" && !demoDerivedInstruments.some(i => i.symbol === activeInst.symbol)) {
      setActiveInst(demoDerivedInstruments[0]);
    }
    if (accountMode === "REAL" && derivCatalogue.length && !derivCatalogue.some(i => i.symbol === activeInst.symbol)) {
      setActiveInst(derivCatalogue[0]);
    }
  }, [accountMode, activeInst.symbol, demoDerivedInstruments, derivCatalogue]);

  const { ticks, lastTick, loading: syntheticLoading, feedStatus, isFresh: liveFeedFresh } = useSyntheticFeed(activeInst.symbol, 1000, accountMode === 'REAL' ? 'DERIV' : 'SYNTHETIC');
  const ledger = useDerivedLedger(activeInst.symbol, ticks, lastTick, accountMode);

  useAutomationEngine({
    marketType: 'derived',
    symbol: activeInst.symbol,
    price: liveFeedFresh ? lastTick?.price : null,
    accountMode,
    execute: async (signal, automation, price) => {
      const built = buildDerivedAutomationOrder({
        signal,
        automation,
        activeSymbol: activeInst.symbol,
        signalPrice: price,
        feedFresh: liveFeedFresh,
        accountMode,
      });
      if (!built.ok) return built;
      return ledger.place(built.order);
    },
  });

  const rows = useMemo(() => toLedgerRows(ledger.open, ledger.history, lastTick), [ledger.open, ledger.history, lastTick]);
  const contractLines = useMemo(() => toContractLines(ledger.open, activeInst.symbol), [ledger.open, activeInst.symbol]);

  useEffect(() => {
    const handleResize = () => setIsMobileViewport(window.innerWidth < 1024);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);



  if (isMobileViewport === null) return <LoadingOverlay message="Initializing Terminal" />;

  if (isMobileViewport) {
    return (
      <>
            <MobileDerivedTerminal 
        activeInst={activeInst}
        onSelect={setActiveInst}
        ticks={ticks}
        lastTick={lastTick}
        loading={syntheticLoading}
        feedStatus={feedStatus}
        source={accountMode === 'REAL' ? 'DERIV' : 'SYNTHETIC'}
        onExecute={ledger.place}
        rows={rows}
        contractLines={contractLines}
        onClosePosition={ledger.closeEarly}
        instruments={derivedInstruments}
        chartAppearance={chartAppearance}
      />
        <PageTutorial
          steps={[
            { selector: "#tour-derived-mobile-markets", title: "Choose a Derived market", description: "Browse the synthetic indices available to this account and select the market you want to review." },
            { selector: "#tour-derived-mobile-chart", title: "Review live ticks", description: "Read the current chart and last-digit statistics. Confirm the feed is updating before entering a contract." },
            { selector: "#tour-derived-mobile-trade", title: "Configure a contract", description: "Choose the contract conditions, stake and duration in the trade drawer, then review the payout before submission." },
            { selector: "#tour-derived-mobile-orders", title: "Review orders and cash out", description: "Review open and settled contracts in Orders, including remaining time or ticks, running profit and loss, and early cash-out availability." },
          ]}
          storageKey="varban_page_tutorial_derived_terminal_mobile"
          delay={1400}
        />
      </>
    );
  }

  const derivedTutorialSteps: TutorialStep[] = [
    { selector: "#tour-derived-market", title: "Choose a Derived market", description: "Select the synthetic index you want to review. Confirm that the Deriv feed is live and the latest tick is current before entering a contract." },
    { selector: "#tour-derived-chart", title: "Read the live tick chart", description: "Review recent tick movement and any contract markers. The chart is market information, not a prediction or guarantee of the next tick." },
    { selector: "#tour-derived-order-controls", title: "Configure a contract", description: "Choose the contract type, direction, duration in ticks or time, and stake. Check the payout and account mode before submitting." },
    { selector: "#tour-derived-activity", title: "Monitor and cash out", description: "Track open and settled contracts, elapsed time or ticks remaining, and recorded results. Use early cash-out only while the contract is still eligible and a fresh market quote is available." },
  ];

  return (
    <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-white text-[#101828]">
      <header className="relative z-[200] flex h-16 shrink-0 items-center justify-between border-b border-[#E4E4E4] bg-white px-4 shadow-sm md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={() => setIsMobileMenuOpen(true)} aria-label={c(locale, "openNavigation")} className="rounded-lg p-2 text-[#344054] hover:bg-[#F2F4F7] xl:hidden"><Menu className="h-5 w-5" /></button>
          <Link href="/client/dashboard" className="shrink-0"><Image src="/assets/logo2.png" alt="Varban Markets" width={95} height={22} className="h-5 w-auto object-contain" priority /></Link>
          <div className="hidden border-l border-[#E4E4E4] pl-4 md:block">
            <h1 className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Derived Terminal</h1>
            <p className="text-[8px] uppercase tracking-wider text-[#6B7280]">Synthetic and derived markets</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <div className="hidden text-right sm:block"><p className="text-[8px] font-bold uppercase text-[#667085]">{accountMode} balance</p><p className="font-mono text-xs font-bold text-[#0055FF]">$ {formatNumber(balance,{minimumFractionDigits:2})}</p></div>
          <div className="hidden items-center gap-2 xl:flex">
            <AppSelect aria-label={c(locale,"languageLabel")} value={locale} onChange={e=>setLocale(e.target.value as LocaleCode)} className="max-w-[100px] rounded-lg border border-[#E4E4E4] bg-white px-2 py-2 text-[10px]">{Object.entries(LANGUAGE_LABELS).map(([code,label])=><option key={code} value={code}>{label}</option>)}</AppSelect>
            <AppSelect aria-label={c(locale,"timezoneLabel")} value={activeTimezone} onChange={async e=>{if(user&&db){const {doc,setDoc}=await import('firebase/firestore');await setDoc(doc(db,"users",user.uid),{preferences:{timezone:e.target.value}},{merge:true});}}} className="max-w-[105px] rounded-lg border border-[#E4E4E4] bg-white px-2 py-2 text-[10px]"><option value="UTC-8">UTC -08:00</option><option value="UTC-5">UTC -05:00</option><option value="UTC+0">UTC +00:00</option><option value="UTC+1">UTC +01:00</option><option value="UTC+8">UTC +08:00</option></AppSelect>
          </div>
          <button onClick={()=>setIsProfileDropdownOpen(v=>!v)} aria-label={c(locale,"openProfile")} className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#0055FF] text-xs font-bold text-white"><ProfileAvatar user={user} profile={profile} className="h-full w-full rounded-full object-cover" /></button>
          <ProfileDropdown user={user} profile={profile} accountMode={accountMode} demoBalance={demoBalance} isOpen={isProfileDropdownOpen} onClose={()=>setIsProfileDropdownOpen(false)} onSelectMode={setAccountMode}/>
        </div>
      </header>
      <div aria-label="Derived market toolbar" className="z-[100] flex min-h-11 shrink-0 items-center justify-between gap-3 border-b border-[#E4E4E4] bg-white px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden text-[9px] font-bold uppercase tracking-widest text-[#667085] sm:inline">Market</span>
          <AppSelect id="tour-derived-market" aria-label="Derived market" value={activeInst.symbol} onChange={e => { const item = derivedInstruments.find(i => i.symbol === e.target.value); if (item) setActiveInst(item); }} disabled={catalogueLoading || derivedInstruments.length === 0} className="max-w-[min(70vw,280px)] border border-[#E4E4E4] bg-white px-3 py-2 text-[10px] font-semibold text-[#344054] disabled:opacity-50">
            {derivedInstruments.map(item => <option key={item.symbol} value={item.symbol}>{item.name} ({item.symbol})</option>)}
            {catalogueLoading && <option value={activeInst.symbol}>Loading Deriv catalogue…</option>}
          </AppSelect>
          {catalogueLoading && <span className="hidden text-[9px] text-[#667085] sm:inline">Updating market list…</span>}
        </div>
        <Link href="/client/derived-history" className="inline-flex shrink-0 items-center border border-[#E4E4E4] px-3 py-2 text-[10px] font-semibold text-[#344054] hover:bg-[#F7F7F5]">Contract history</Link>
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden relative">
        <div className="group/sidebar relative z-30 hidden xl:block h-full w-16 shrink-0 overflow-hidden transition-[width] duration-300 ease-out hover:w-64 focus-within:w-64"><AuthedSidebar className="h-full w-full"/></div>
        <main className="flex min-w-0 flex-1 overflow-hidden">
          <ResizablePanelGroup direction="horizontal" className="flex-grow overflow-hidden">
            <ResizablePanel defaultSize={75} minSize={40}>
              <ResizablePanelGroup direction="vertical">
                <ResizablePanel defaultSize={68} minSize={32}>
                  <div className="flex h-full min-h-0 flex-col bg-[#F7F7F5]">
                    <div id="tour-derived-chart" className="min-h-0 flex-1 p-1"><SyntheticChart activeInst={activeInst} ticks={ticks} loading={syntheticLoading} contractLines={contractLines} lastTick={lastTick} feedStatus={feedStatus} source={accountMode === 'REAL' ? 'DERIV' : 'SYNTHETIC'} onSelectMarket={setActiveInst} showRangeSelector={false} initialRange="all" appearance={chartAppearance}/></div>
                  </div>
                </ResizablePanel>
                <ResizableHandle withHandle />
                <ResizablePanel defaultSize={32} minSize={18}>
                  <section id="tour-derived-activity" aria-label="Contract activity" className="h-full min-h-0 overflow-y-auto border-t border-[#E4E4E4] bg-white p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-[10px] font-bold uppercase tracking-widest">Contract activity</h3>
                      <span className="text-[9px] font-semibold text-[#667085]">{ledger.open.length} open · {ledger.history.length} settled</span>
                    </div>
                    {ledger.open.length===0&&ledger.history.length===0?<p className="rounded-lg bg-[#F8FAFD] p-4 text-center text-[10px] text-[#667085]">{c(locale,"emptyContractActivity")}</p>:<div className="divide-y divide-[#EAECF0]">{[...ledger.open.map(item=>({...item,__open:true})),...ledger.history.slice(0,12).map(item=>({...item,__open:false}))].slice(0,20).map((item:any)=><div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-2.5"><div className="flex justify-between gap-2 text-[10px]"><b>{item.symbol||activeInst.symbol} · {item.side||item.type||"Contract"}</b><span className={item.__open?"text-[#0055FF]":"text-[#16835B]"}>{item.__open?"OPEN":"SETTLED"}</span></div><div className="mt-1 text-[9px] text-[#667085]">{contractTerm(item)}</div><div className="mt-1 text-[9px] text-[#667085]">Executed: {contractDateTime(item.entryTime??item.entryAt??item.openedAt??item.timestamp)}</div><div className="text-[9px] text-[#667085]">Stake: $ {Number(item.stake||0).toFixed(2)}</div></div>)}</div>}
                  </section>
                </ResizablePanel>
              </ResizablePanelGroup>
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={25} minSize={22}>
              <div className="flex h-full min-w-0 flex-col overflow-hidden border-l border-[#E4E4E4] bg-white">
                <div className="grid shrink-0 grid-cols-2 border-b border-[#E4E4E4]">
                  {([{id:"TRADE",label:"Trade",icon:FilePenLine},{id:"STATS",label:"Last digits",icon:BarChart2}] as const).map(tab=><button key={tab.id} type="button" onClick={()=>setActiveRightTab(tab.id)} className={cn("flex flex-col items-center gap-1 border-b-2 py-3 text-[8px] font-bold uppercase tracking-wide",activeRightTab===tab.id?"border-[#0055FF] bg-[#0055FF]/5 text-[#0055FF]":"border-transparent text-[#667085] hover:bg-[#F7F7F5]")}><tab.icon className="h-3.5 w-3.5"/>{tab.label}</button>)}
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {activeRightTab==="TRADE"?<><div id="tour-derived-order-controls"><DerivedTradeControls instrument={activeInst} livePrice={lastTick?.price??null} balance={balance} accountMode={accountMode} entryTick={lastTick?.tick} onExecute={ledger.place} confirmationPresentation="sidebar"/></div></>:activeRightTab==="STATS"?<div className="p-3"><div className="mb-3"><h3 className="text-xs font-bold">Last Digit Intelligence</h3><p className="text-[10px] text-[#667085]">Live distribution across the observed tick sample</p></div><DigitStats symbol={activeInst.symbol} livePrice={lastTick?.price??null} ticks={ticks}/></div>: null}
                </div>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </main>
      </div>
      {isMobileMenuOpen&&<div className="fixed inset-0 z-[400] xl:hidden"><button aria-label="Close navigation" className="absolute inset-0 bg-[#101828]/50" onClick={()=>setIsMobileMenuOpen(false)}/><div className="absolute bottom-0 left-0 top-0 w-[min(280px,86vw)] overflow-y-auto bg-white shadow-2xl"><AuthedSidebar isMobile onLinkClick={()=>setIsMobileMenuOpen(false)}/></div></div>}
      <PageTutorial steps={derivedTutorialSteps} storageKey="varban_page_tutorial_derived_terminal" delay={1400} />
    </div>
  );
}

export default function DerivedTerminalPage() {
  return (<Suspense fallback={<LoadingOverlay message="Synchronizing Derived Matching Engine" />}><DerivedTerminalContent /></Suspense>);
}
