'use client';

import AppSelect from '@/components/ui/app-select';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AuthedLayout from '@/components/layout/AuthedLayout';
import { Card } from '@/components/ui/card';
import { cn } from '@/app/lib/utils';
import { useUser, useFirestore } from '@/firebase';
import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { AVAILABLE_INSTRUMENTS } from '@/app/lib/instruments';
import { AUTOMATION_TEMPLATES, AutomationMarket } from '@/app/lib/automations/catalog';
import AutomationBacktest from '@/components/automations/AutomationBacktest';
import DerivedAutomationBacktest from '@/components/automations/DerivedAutomationBacktest';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientPageText } from '@/app/lib/client-page-translations';
import { authFetch } from '@/app/lib/auth-fetch';

type Tab = 'discover' | 'manage' | 'history' | 'backtest' | 'settings';
type AutomationDoc = {
  id: string;
  recordType?: string;
  templateId?: string;
  strategyId?: string;
  name?: string;
  description?: string;
  category?: string;
  marketType?: AutomationMarket;
  symbol?: string;
  stake?: number;
  maxStake?: number;
  maxDailyRuns?: number;
  cooldownSeconds?: number;
  stopLossPercent?: number;
  takeProfitPercent?: number;
  martingaleEnabled?: boolean;
  martingaleMultiplier?: number;
  maxMartingaleSteps?: number;
  maxDailyLoss?: number;
  martingaleStep?: number;
  nextStake?: number;
  dailyLossDate?: string;
  dailyLossAmount?: number;
  timeframe?: string;
  minStake?: number;
  instrumentMaxStake?: number;
  enabled?: boolean;
  status?: string;
  lastStatus?: string;
  lastError?: string | null;
  createdAt?: number;
  updatedAt?: number;
  [key: string]: any;
};

const DEFAULT_SETTINGS = {
  recordType: 'settings',
  enabled: true,
  backgroundEnabled: false,
  maxStake: 100,
  maxDailyRuns: 10,
  maxDailyLoss: 250,
  cooldownSeconds: 60,
  notifyOnRun: true,
  notifyOnFailure: true,
  requireDemoAccount: false,
  updatedAt: Date.now(),
};

const fieldClass = 'w-full rounded-lg border border-[#D8DDE5] bg-white px-3 py-2.5 text-sm text-[#191719] outline-none focus:border-[#F36B0B] focus:ring-2 focus:ring-[#F36B0B]/10';
const labelClass = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#777477]';

export default function AutomationsWorkspace() {
  const { locale } = useTranslation();
  const tx = (text: string) => clientPageText(locale, text);
  const { user } = useUser();
  const db = useFirestore();
  const [tab, setTab] = useState<Tab>('discover');
  const [records, setRecords] = useState<AutomationDoc[]>([]);
  const [settings, setSettings] = useState<any>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [marketFilter, setMarketFilter] = useState<'all' | AutomationMarket>('all');
  const [editorTemplate, setEditorTemplate] = useState<any>(null);
  const [editing, setEditing] = useState<AutomationDoc | null>(null);
  const [saving, setSaving] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState('default');
  const [pricingEnabled, setPricingEnabled] = useState(false);
  const [automationPrices, setAutomationPrices] = useState<Record<string, { enabled: boolean; priceUsd: number }>>({});
  const [entitlements, setEntitlements] = useState<string[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [purchasingTemplate, setPurchasingTemplate] = useState<string | null>(null);
  const [selectedPurchaseTemplate, setSelectedPurchaseTemplate] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    marketType: 'standard' as AutomationMarket,
    symbol: 'BTC/USD',
    stake: 10,
    maxStake: 100,
    maxDailyRuns: 10,
    cooldownSeconds: 60,
    stopLossPercent: 1,
    takeProfitPercent: 2,
    martingaleEnabled: false,
    martingaleMultiplier: 2,
    maxMartingaleSteps: 3,
    maxDailyLoss: 50,
    timeframe: '1m',
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'backtest') setTab('backtest');
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) setNotificationPermission(Notification.permission);
  }, []);

  useEffect(() => {
    if (!user?.uid) {
      setPricingEnabled(false); setAutomationPrices({}); setEntitlements([]); setWalletBalance(0);
      return;
    }
    let active = true;
    const loadPricing = async () => {
      try {
        const response = await authFetch(user, "/api/client/automations/pricing");
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || "Automation pricing is unavailable.");
        if (!active) return;
        setPricingEnabled(data.enabled === true);
        setAutomationPrices(data.prices || {});
        // Pricing and wallet metadata are ancillary. Paid ownership is loaded
        // independently from the user's read-only entitlement documents below.
        setWalletBalance(Number(data.balance || 0));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Automation access could not be verified.");
      }
    };
    void loadPricing();
    return () => { active = false; };
  }, [user?.uid]);

  // Keep paid ownership independent of the pricing API. A temporary server
  // pricing outage must not hide strategies that the user already owns.
  useEffect(() => {
    if (!db || !user?.uid) {
      setEntitlements([]);
      return;
    }
    const cacheKey = `varban:automation-entitlements:${user.uid}`;
    try {
      const cached = JSON.parse(window.localStorage.getItem(cacheKey) || "[]");
      if (Array.isArray(cached)) setEntitlements(cached.filter((id): id is string => typeof id === "string"));
    } catch {
      // A malformed or unavailable local cache must not affect server execution.
    }
    return onSnapshot(
      collection(db, `users/${user.uid}/automationEntitlements`),
      snapshot => {
        const owned = snapshot.docs
          .filter(item => item.data().status === "active")
          .map(item => item.id);
        setEntitlements(owned);
        try { window.localStorage.setItem(cacheKey, JSON.stringify(owned)); } catch {}
      },
      err => {
        // Preserve last-known display access on transient listener failures.
        // The execution engine and server APIs still verify current entitlement.
        console.error("Automation entitlement listener failed:", err);
      }
    );
  }, [db, user?.uid]);

  const refreshAutomationAccess = async () => {
    if (!user) return;
    const response = await authFetch(user, "/api/client/automations/pricing");
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error || "Automation access could not be refreshed.");
    setPricingEnabled(data.enabled === true);
    setAutomationPrices(data.prices || {});
    setWalletBalance(Number(data.balance || 0));
  };

  const purchaseAutomation = async (templateId: string) => {
    if (!user || purchasingTemplate) return;
    setPurchasingTemplate(templateId); setError(""); setNotice("");
    try {
      const response = await authFetch(user, "/api/client/automations/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "The automation purchase could not be completed.");
      try { await refreshAutomationAccess(); } catch (refreshError) {
        console.warn("Purchase succeeded but pricing metadata refresh is unavailable:", refreshError);
      }
      const template = AUTOMATION_TEMPLATES.find(item => item.id === templateId);
      setNotice(data.alreadyOwned ? "You already own this automation strategy." : `${template?.name || "Automation"} unlocked for USD ${Number(data.priceUsd || 0).toFixed(2)}. Your owned strategy will appear as its entitlement sync completes.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The automation purchase could not be completed.");
    } finally { setPurchasingTemplate(null); }
  };

  useEffect(() => {
    if (!db || !user?.uid) { setLoading(false); return; }
    const unsubscribe = onSnapshot(collection(db, `users/${user.uid}/bots`), snapshot => {
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() } as AutomationDoc));
      setRecords(rows);
      const savedSettings = rows.find(row => row.id === 'settings' && row.recordType === 'settings');
      if (savedSettings) setSettings({ ...DEFAULT_SETTINGS, ...savedSettings });
      setLoading(false);
    }, err => {
      console.error('Automations listener failed:', err);
      setError(tx("We could not load your automations. Check your connection and permissions."));
      setLoading(false);
    });
    return unsubscribe;
  }, [db, user?.uid]);

  const automations = useMemo(() => records.filter(row => row.recordType === 'automation'), [records]);
  const runs = useMemo(() => records.filter(row => row.recordType === 'run').sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)), [records]);
  const activeCount = settings.enabled ? automations.filter(row => row.enabled && row.status !== 'paused').length : 0;
  const todayKey = new Date().toISOString().slice(0, 10);
  const globalRunsToday = settings.dailyRunDate === todayKey ? Number(settings.dailyRunCount || 0) : 0;
  const categories = ['All', ...Array.from(new Set(AUTOMATION_TEMPLATES.map(item => item.category)))];
  const filteredTemplates = AUTOMATION_TEMPLATES.filter(item => {
    const q = search.trim().toLowerCase();
    return (category === 'All' || item.category === category)
      && (marketFilter === 'all' || item.markets.includes(marketFilter))
      && (!q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q));
  });

  const symbols = AVAILABLE_INSTRUMENTS.filter(item => item.status === 'Open' && item.executionEnabled !== false && (item.category === 'Synthetic Indices' ? form.marketType === 'derived' : form.marketType === 'standard'));

  const openCreate = (template: any) => {
    const defaultMarket: AutomationMarket = template.markets.includes('standard') ? 'standard' : 'derived';
    const defaultSymbol = AVAILABLE_INSTRUMENTS.find(item => item.status === 'Open' && (defaultMarket === 'derived'
      ? item.category === 'Synthetic Indices'
      : item.category !== 'Synthetic Indices'));
    setEditing(null);
    setEditorTemplate(template);
    setForm({
      name: template.name,
      marketType: defaultMarket,
      symbol: defaultSymbol?.symbol || (defaultMarket === 'derived' ? 'V10' : 'BTC/USD'),
      stake: defaultSymbol?.minStake || (defaultMarket === 'derived' ? 1 : 10),
      maxStake: Math.max(Number(settings.maxStake || 1000), defaultSymbol?.minStake || 1),
      timeframe: '1m',
      maxDailyRuns: Number(settings.maxDailyRuns || 10),
      cooldownSeconds: Number(settings.cooldownSeconds || 60),
      stopLossPercent: 1,
      takeProfitPercent: 2,
      martingaleEnabled: false,
      martingaleMultiplier: 2,
      maxMartingaleSteps: 3,
      maxDailyLoss: 50,
    });
    setError('');
  };

  const openEdit = (automation: AutomationDoc) => {
    const template = AUTOMATION_TEMPLATES.find(item => item.id === automation.templateId);
    if (!template) { setError(tx("This automation template is no longer available.")); return; }
    setEditing(automation);
    setEditorTemplate(template);
    setForm({
      name: automation.name || template.name,
      marketType: automation.marketType || 'standard',
      symbol: automation.symbol || 'BTC/USD',
      stake: Number(automation.stake || 10),
      maxStake: Number(automation.maxStake || settings.maxStake || 100),
      maxDailyRuns: Number(automation.maxDailyRuns || settings.maxDailyRuns || 10),
      cooldownSeconds: Number(automation.cooldownSeconds || settings.cooldownSeconds || 60),
      stopLossPercent: Number(automation.stopLossPercent ?? 1),
      takeProfitPercent: Number(automation.takeProfitPercent ?? 2),
      martingaleEnabled: Boolean(automation.martingaleEnabled),
      martingaleMultiplier: Number(automation.martingaleMultiplier ?? 2),
      maxMartingaleSteps: Number(automation.maxMartingaleSteps ?? 3),
      maxDailyLoss: Number(automation.maxDailyLoss ?? 50),
      timeframe: automation.timeframe || '1m',
    });
    setError('');
  };

  const saveAutomation = async () => {
    if (!db || !user?.uid || !editorTemplate) return;
    const instrument = AVAILABLE_INSTRUMENTS.find(item => item.symbol === form.symbol);
    if (!form.name.trim() || !instrument || instrument.status !== 'Open') { setError(tx("Enter a name and select a currently open market.")); return; }
    if (!Number.isFinite(form.stake) || form.stake < instrument.minStake) {
      setError(tx("Stake must be at least the market minimum."));
      return;
    }
    if (form.marketType === 'standard' && [form.stopLossPercent, form.takeProfitPercent].some(value => !Number.isFinite(value) || value < 0 || value > 100)) { setError(tx("Stop loss and take profit must be between 0% and 100%.")); return; }
    if (![form.maxDailyLoss, form.martingaleMultiplier, form.maxMartingaleSteps].every(Number.isFinite) || form.maxDailyLoss < 0 || form.martingaleMultiplier < 1 || form.martingaleMultiplier > 10 || form.maxMartingaleSteps < 0 || form.maxMartingaleSteps > 20) { setError(tx("Check the daily loss cap, martingale multiplier and maximum steps.")); return; }
    if (!editorTemplate.markets.includes(form.marketType)) {
      setError(tx("This strategy is not available for the selected trading terminal."));
      return;
    }
    setSaving(true);
    setError('');
    const now = Date.now();
    const id = editing?.id || `auto_${editorTemplate.id}_${now}`;
    const payload = {
      recordType: 'automation',
      templateId: editorTemplate.id,
      strategyId: editorTemplate.strategyId,
      name: form.name.trim(),
      description: editorTemplate.description,
      category: editorTemplate.category,
      marketType: form.marketType,
      symbol: form.symbol,
      stake: Number(form.stake),
      maxStake: Number(form.maxStake),
      maxDailyRuns: Number(form.maxDailyRuns),
      cooldownSeconds: Number(form.cooldownSeconds),
      stopLossPercent: form.marketType === 'standard' ? Number(form.stopLossPercent) : 0,
      takeProfitPercent: form.marketType === 'standard' ? Number(form.takeProfitPercent) : 0,
      martingaleEnabled: Boolean(form.martingaleEnabled),
      martingaleMultiplier: Number(form.martingaleMultiplier),
      maxMartingaleSteps: Number(form.maxMartingaleSteps),
      maxDailyLoss: Number(form.maxDailyLoss),
      martingaleStep: editing?.martingaleStep || 0,
      nextStake: editing?.nextStake || Number(form.stake),
      dailyLossDate: editing?.dailyLossDate || null,
      dailyLossAmount: editing?.dailyLossAmount || 0,
      timeframe: form.timeframe,
      minStake: instrument.minStake,
      instrumentMaxStake: instrument.maxStake,
      enabled: editing ? Boolean(editing.enabled) : false,
      status: editing?.status || 'paused',
      createdAt: editing?.createdAt || now,
      updatedAt: now,
      lastSignal: editing?.lastSignal ?? null,
    };
    try {
      await setDoc(doc(db, `users/${user.uid}/bots/${id}`), payload, { merge: true });
      setNotice(editing ? tx("Automation updated.") : tx("Automation added. Review its settings, then enable it when ready."));
      setEditorTemplate(null);
      setEditing(null);
    } catch (err) {
      console.error(err);
      setError(tx("We could not save this automation. Please try again."));
    } finally { setSaving(false); }
  };

  const toggleAutomation = async (automation: AutomationDoc) => {
    if (!db || !user?.uid) return;
    const enabled = !automation.enabled;
    try {
      await updateDoc(doc(db, `users/${user.uid}/bots/${automation.id}`), {
        enabled,
        liveEnabled: enabled,
        executionMode: 'LIVE',
        status: enabled ? 'active' : 'paused',
        ...(enabled ? {} : { martingaleStep: 0, nextStake: Number(automation.stake || 0), martingaleResetAt: Date.now() }),
        updatedAt: Date.now(),
      });
      setNotice(enabled ? `${automation.name} enabled for live & demo trading.` : `${automation.name} paused.`);
    } catch { setError(tx("Could not update the automation status.")); }
  };

  const duplicateAutomation = async (automation: AutomationDoc) => {
    if (!db || !user?.uid) return;
    const id = `auto_copy_${Date.now()}`;
    try {
      const copy = Object.fromEntries(Object.entries(automation).filter(([key]) => key !== 'id'));
      await setDoc(doc(db, `users/${user.uid}/bots/${id}`), {
        ...copy, name: `${automation.name || 'Automation'} copy`,
        enabled: false, status: 'paused', createdAt: Date.now(), updatedAt: Date.now(),
        lastSignal: null, lastTriggeredAt: null, lastEvaluatedAt: null, dailyRunCount: 0, lastStatus: null, lastError: null, executionLockUntil: 0, martingaleStep: 0, nextStake: Number(automation.stake || 0), dailyLossAmount: 0, dailyLossDate: null, lastSettledOrderId: null,
      });
      setNotice(tx("A paused copy was created."));
    } catch { setError(tx("Could not duplicate this automation.")); }
  };

  const removeAutomation = async (automation: AutomationDoc) => {
    if (!db || !user?.uid || !window.confirm(`Delete ${automation.name || 'this automation'}? Its execution history will remain available.`)) return;
    try {
      await deleteDoc(doc(db, `users/${user.uid}/bots/${automation.id}`));
      setNotice(tx("Automation deleted. Existing run history was retained."));
    } catch { setError(tx("Could not delete this automation.")); }
  };

  const saveSettings = async () => {
    if (!db || !user?.uid) return;
    if (!Number.isFinite(Number(settings.maxStake)) || Number(settings.maxStake) < 1 || Number(settings.maxStake) > 5000 || Number(settings.maxDailyRuns) < 1 || Number(settings.maxDailyRuns) > 100 || !Number.isFinite(Number(settings.maxDailyLoss)) || Number(settings.maxDailyLoss) < 0 || Number(settings.maxDailyLoss) > 5000 || Number(settings.cooldownSeconds) < 10 || Number(settings.cooldownSeconds) > 86400) {
      setError(tx("Check the maximum stake, daily run limit and cooldown values.")); return;
    }
    setSaving(true); setError('');
    try {
      await setDoc(doc(db, `users/${user.uid}/bots/settings`), {
        recordType: 'settings',
        enabled: Boolean(settings.enabled),
        backgroundEnabled: Boolean(settings.backgroundEnabled),
        maxStake: Number(settings.maxStake),
        maxDailyRuns: Number(settings.maxDailyRuns),
        maxDailyLoss: Number(settings.maxDailyLoss),
        cooldownSeconds: Number(settings.cooldownSeconds),
        notifyOnRun: Boolean(settings.notifyOnRun),
        notifyOnFailure: Boolean(settings.notifyOnFailure),
        requireDemoAccount: false,
        updatedAt: Date.now(),
      }, { merge: true });
      setNotice(tx("Automation settings saved."));
    } catch { setError(tx("Settings could not be saved.")); }
    finally { setSaving(false); }
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'discover', label: tx("Marketplace") },
    { id: 'manage', label: tx("My automations") },
    { id: 'history', label: tx("Execution history") },
    { id: 'backtest', label: tx("Backtest") },
    { id: 'settings', label: tx("Settings") },
  ];

  return (
    <AuthedLayout title={tx("Automations")} subtitle={tx("Build, manage and monitor rule-based trading workflows")}>
      <div className="mx-auto max-w-7xl space-y-6 pb-16">
        <section className="overflow-hidden rounded-2xl border border-[#E3E7EE] bg-white shadow-sm">
          <div className="grid gap-8 bg-[#0C1424] px-6 py-8 text-white md:grid-cols-[1.4fr_1fr] md:px-10 md:py-10">
            <div className="max-w-2xl">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9DBBFF]">{tx("SKYDALE GLOBAL MARKET / AUTOMATION STUDIO")}</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">{tx("Put your trading rules to work.")}</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">{tx("Choose a strategy, configure its market and risk limits, then monitor every signal and demo order from one workspace.")}</p>
              <p className="mt-5 inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#DCE7FF]">{tx("Paid strategy access · Demo execution only · No guaranteed outcomes")}</p>
            </div>
            <div className="grid grid-cols-3 gap-2 self-end">
              {[[tx("Strategies"), String(AUTOMATION_TEMPLATES.length)], [tx("Configured"), String(automations.length)], [tx("Enabled"), String(activeCount)]].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-white/55">{label}</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[#E7E3E0] bg-[#F7FBF7] px-4 py-2.5 text-[11px] text-[#191719]"><span>Real wallet balance: <strong className="tabular-nums text-[#191719]">USD {walletBalance.toFixed(2)}</strong></span><span>All {AUTOMATION_TEMPLATES.length} strategies unlocked</span></div>
          <div className="flex flex-wrap gap-1 border-t border-[#E7E3E0] bg-white p-2">
            {tabs.map(item => (
              <button key={item.id} type="button" onClick={() => { setTab(item.id); setNotice(''); setError(''); }} className={cn('rounded-lg px-4 py-2.5 text-xs font-semibold transition', tab === item.id ? 'bg-[#191719] text-white' : 'text-[#777477] hover:bg-[#F8F4EF] hover:text-[#191719]')}>
                {item.label}
                {item.id === 'manage' && <span className="ml-2 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px]">{automations.length}</span>}
              </button>
            ))}
          </div>
        </section>

        {notice && <p role="status" className="rounded-lg border border-[#B8E4D1] bg-[#F0FBF6] px-4 py-3 text-xs font-medium text-[#176B4A]">{notice}</p>}
        {error && <p role="alert" className="rounded-lg border border-[#F2C6C6] bg-[#FFF5F5] px-4 py-3 text-xs font-medium text-[#A12B2B]">{error}</p>}

        {tab === 'discover' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#191719]">{tx("Strategy library")}</h2>
                <p className="mt-1 text-xs text-[#777477]">{tx("24 configurable templates. Live signals use the active terminal feed; historical tests use the configured OHLC provider.")}</p>
              </div>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder={tx("Search strategies…")} className="w-full rounded-lg border border-[#D8DDE5] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#F36B0B] lg:max-w-xs" />
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map(item => <button key={item} type="button" onClick={() => setCategory(item)} className={cn('rounded-full border px-3 py-2 text-[11px] font-semibold', category === item ? 'border-[#191719] bg-[#191719] text-white' : 'border-[#E7E3E0] bg-white text-[#777477] hover:border-[#777477]')}>{item}</button>)}
              <AppSelect value={marketFilter} onChange={e => setMarketFilter(e.target.value as any)} className="rounded-full border border-[#E7E3E0] bg-white px-3 py-2 text-[11px] font-semibold text-[#191719]">
                <option value="all">{tx("All terminals")}</option><option value="standard">{tx("Markets Terminal")}</option><option value="derived">{tx("Derived Terminal")}</option>
              </AppSelect>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredTemplates.map(template => (
                <Card key={template.id} className="flex flex-col rounded-xl border-[#E7E3E0] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#B7C8E8] hover:shadow-md">
                  <div className="flex items-center justify-between gap-3">
                    <span className="rounded-full bg-[#F8F4EF] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[#191719]">{template.category}</span>
                    <span className={cn('text-[10px] font-semibold', template.complexity === 'Low' ? 'text-[#F36B0B]' : template.complexity === 'High' ? 'text-[#B54708]' : 'text-[#777477]')}>{template.complexity} complexity</span>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-[#191719]">{template.name}</h3>
                  <p className="mt-2 min-h-[60px] text-xs leading-5 text-[#777477]">{template.description}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {template.markets.map(market => <span key={market} className="rounded-md border border-[#E7E3E0] px-2 py-1 text-[9px] font-medium text-[#191719]">{market === 'standard' ? tx("Markets Terminal") : tx("Derived Terminal")}</span>)}
                  </div>
                  <button type="button" onClick={() => openCreate(template)} className="mt-5 min-h-10 w-full rounded-lg bg-[#191719] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#293548]">{tx("Configure automation")}</button>
                </Card>
              ))}
            </div>
            {filteredTemplates.length === 0 && <div className="rounded-xl border border-dashed border-[#E7E3E0] bg-white p-12 text-center text-sm text-[#777477]">{tx("No strategies match these filters.")}</div>}
          </div>
        )}

        {tab === 'manage' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><h2 className="text-lg font-semibold text-[#191719]">{tx("Your automations")}</h2><p className="mt-1 text-xs text-[#777477]">{tx("Edit rules, pause execution or create a separate copy.")}</p></div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#777477]">{tx("Background mode can run across client pages when enabled in Settings")}</p>
            </div>
            {loading ? <p className="py-10 text-center text-sm text-[#777477]">{tx("Loading automations…")}</p> : automations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E7E3E0] bg-white p-12 text-center"><h3 className="text-sm font-semibold text-[#191719]">{tx("No automations configured")}</h3><p className="mt-2 text-xs text-[#777477]">{tx("Choose a strategy from the marketplace to create your first automation.")}</p><button onClick={() => setTab('discover')} className="mt-4 rounded-lg bg-[#191719] px-4 py-2.5 text-xs font-semibold text-white">{tx("Browse strategies")}</button></div>
            ) : automations.map(automation => (
              <div key={automation.id} className="grid gap-4 rounded-xl border border-[#E7E3E0] bg-white p-5 shadow-sm lg:grid-cols-[1fr_auto] lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-[#191719]">{automation.name}</h3><span className={cn('rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider', automation.enabled ? 'bg-[#EAF7EB] text-[#F36B0B]' : 'bg-[#F8F4EF] text-[#777477]')}>{automation.enabled ? (settings.enabled ? tx("Enabled") : 'Master paused') : 'Paused'}</span><span className="text-[10px] text-[#777477]">{automation.lastStatus ? `Latest status: ${automation.lastStatus}` : 'No runs yet'}</span></div>
                  <p className="mt-1 text-xs text-[#777477]">{automation.symbol} · {automation.marketType === 'derived' ? tx("Derived Terminal") : tx("Markets Terminal")} · Base stake ${automation.stake} · Next stake ${Number(automation.nextStake || automation.stake || 0).toFixed(2)} · Max {automation.maxDailyRuns} runs/day</p><p className="mt-1 text-[10px] text-[#777477]">Daily loss ${Number(automation.dailyLossAmount || 0).toFixed(2)} / ${Number(automation.maxDailyLoss || 50).toFixed(2)} · Martingale {automation.martingaleEnabled ? `step ${Number(automation.martingaleStep || 0)} of ${Number(automation.maxMartingaleSteps || 3)}` : 'off'}</p>
                  {automation.lastError && <p className="mt-2 text-[11px] text-[#B42318]">{automation.lastError}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => toggleAutomation(automation)} className={cn('rounded-lg px-3 py-2 text-[11px] font-semibold', automation.enabled ? 'border border-[#E7E3E0] text-[#191719]' : 'bg-[#191719] text-white')}>{automation.enabled ? tx("Pause") : tx("Enable")}</button>
                  <button onClick={() => openEdit(automation)} className="rounded-lg border border-[#E7E3E0] px-3 py-2 text-[11px] font-semibold text-[#191719]">{tx("Edit")}</button>
                  <button onClick={() => duplicateAutomation(automation)} className="rounded-lg border border-[#E7E3E0] px-3 py-2 text-[11px] font-semibold text-[#191719]">{tx("Duplicate")}</button>
                  <button onClick={() => removeAutomation(automation)} className="rounded-lg border border-[#F0CACA] px-3 py-2 text-[11px] font-semibold text-[#B42318]">{tx("Delete")}</button>
                </div>
              </div>
            ))}
          </section>
        )}

        {tab === 'history' && (
          <section className="overflow-hidden rounded-xl border border-[#E7E3E0] bg-white shadow-sm">
            <div className="border-b border-[#E7E3E0] p-3"><h2 className="text-lg font-semibold text-[#191719]">{tx("Execution history")}</h2><p className="mt-1 text-xs text-[#777477]">{tx("Every automation signal and demo order attempt is recorded here.")}</p></div>
            {runs.length === 0 ? <p className="p-12 text-center text-sm text-[#777477]">{tx("No execution records yet. Signals will appear when an enabled automation meets its conditions.")}</p> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-[#F7FBF7] text-[10px] uppercase tracking-wider text-[#777477]"><tr>{['Time','Automation','Market','Signal','Stake','Status','Details'].map(label => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{runs.slice(0,100).map(run => <tr key={run.id} className="border-t border-[#F0F2F5]"><td className="px-4 py-3 text-[#777477]">{run.createdAt ? new Date(run.createdAt).toLocaleString() : '—'}</td><td className="px-4 py-3 font-semibold text-[#191719]">{run.automationName}</td><td className="px-4 py-3 text-[#191719]">{run.symbol} · {run.marketType}</td><td className="px-4 py-3 font-semibold">{run.signal}</td><td className="px-4 py-3 tabular-nums">{run.stake}</td><td className="px-4 py-3"><span className={cn('rounded-full px-2 py-1 text-[9px] font-bold uppercase', run.status === 'success' ? 'bg-[#EAF7EB] text-[#F36B0B]' : 'bg-[#FEF3F2] text-[#B42318]')}>{run.status}</span></td><td className="max-w-[260px] px-4 py-3 text-[#777477]">{run.message || '—'}</td></tr>)}</tbody></table></div>
            )}
          </section>
        )}

        {tab === 'backtest' && <div className="space-y-6"><AutomationBacktest automations={automations} /><DerivedAutomationBacktest automations={automations} records={records} /></div>}

        {tab === 'settings' && (
          <section className="max-w-3xl space-y-5 rounded-xl border border-[#E7E3E0] bg-white p-6 shadow-sm">
            <div><h2 className="text-lg font-semibold text-[#191719]">{tx("Automation settings")}</h2><p className="mt-1 text-xs leading-5 text-[#777477]">{tx("These limits apply to the demo automation runner on both trading terminals.")}</p><p className="mt-2 text-xs font-semibold text-[#191719]">Account-wide attempts today: {globalRunsToday} / {Number(settings.maxDailyRuns || 10)} · Daily loss: $ {Number(settings.dailyLossAmount || 0).toFixed(2)} / $ {Number(settings.maxDailyLoss || 250).toFixed(2)}</p></div>
            <label className="flex items-start justify-between gap-4 rounded-lg border border-[#E7E3E0] p-4"><span><span className="block text-sm font-semibold text-[#191719]">{tx("Automation engine")}</span><span className="mt-1 block text-xs text-[#777477]">{tx("Master switch for all your enabled automations.")}</span></span><input type="checkbox" checked={Boolean(settings.enabled)} onChange={e => setSettings((s: any) => ({ ...s, enabled: e.target.checked }))} className="mt-1 h-4 w-4 accent-[#191719]" /></label>
            <label className="flex items-start justify-between gap-4 rounded-lg border border-[#E7E3E0] p-4"><span><span className="block text-sm font-semibold text-[#191719]">{tx("Run while navigating")}</span><span className="mt-1 block text-xs leading-5 text-[#777477]">{tx("Keep demo automations evaluating prices while you visit other client pages. This requires this browser session to remain open; it is not a server-side 24/7 worker.")}</span></span><input type="checkbox" checked={Boolean(settings.backgroundEnabled)} onChange={e => setSettings((s: any) => ({ ...s, backgroundEnabled: e.target.checked }))} className="mt-1 h-4 w-4 accent-[#191719]" /></label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label><span className={labelClass}>{tx("Maximum stake (USD)")}</span><input type="number" min="1" max="5000" value={settings.maxStake} onChange={e => setSettings((s: any) => ({ ...s, maxStake: Number(e.target.value) }))} className={fieldClass} /></label>
              <label><span className={labelClass}>{tx("Maximum runs / day")}</span><input type="number" min="1" max="100" value={settings.maxDailyRuns} onChange={e => setSettings((s: any) => ({ ...s, maxDailyRuns: Number(e.target.value) }))} className={fieldClass} /></label>
              <label><span className={labelClass}>{tx("Maximum daily loss (USD)")}</span><input type="number" min="0" max="5000" value={settings.maxDailyLoss} onChange={e => setSettings((s: any) => ({ ...s, maxDailyLoss: Number(e.target.value) }))} className={fieldClass} /></label>
              <label><span className={labelClass}>{tx("Cooldown (seconds)")}</span><input type="number" min="10" max="86400" value={settings.cooldownSeconds} onChange={e => setSettings((s: any) => ({ ...s, cooldownSeconds: Number(e.target.value) }))} className={fieldClass} /></label>
            </div>
            <div className="space-y-3 rounded-lg bg-[#F7FBF7] p-4">
              <label className="flex items-center justify-between gap-4 text-xs text-[#191719]"><span>{tx("Notify when an automation submits a demo order")}</span><input type="checkbox" checked={Boolean(settings.notifyOnRun)} onChange={e => setSettings((s: any) => ({ ...s, notifyOnRun: e.target.checked }))} className="h-4 w-4 accent-[#191719]" /></label>
              <label className="flex items-center justify-between gap-4 text-xs text-[#191719]"><span>{tx("Notify when an execution fails")}</span><input type="checkbox" checked={Boolean(settings.notifyOnFailure)} onChange={e => setSettings((s: any) => ({ ...s, notifyOnFailure: e.target.checked }))} className="h-4 w-4 accent-[#191719]" /></label>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E3E0] pt-3"><span className="text-[10px] text-[#777477]">Browser notifications: {notificationPermission}</span><button type="button" onClick={async () => { if (!('Notification' in window)) { setError('This browser does not support notifications.'); return; } const permission = await Notification.requestPermission(); setNotificationPermission(permission); }} className="rounded-md border border-[#E7E3E0] px-3 py-2 text-[10px] font-semibold text-[#191719]">{tx("Enable browser notifications")}</button></div>
              <p className="text-[10px] leading-5 text-[#777477]">{tx("Automations execute across both Live and Demo accounts based on your active terminal mode.")}</p>
            </div>
            <button onClick={saveSettings} disabled={saving} className="min-h-11 rounded-lg bg-[#191719] px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save settings'}</button>
          </section>
        )}
      </div>

      {selectedPurchaseTemplate && (() => {
        const selected = AUTOMATION_TEMPLATES.find(item => item.id === selectedPurchaseTemplate);
        const price = Number(automationPrices[selectedPurchaseTemplate]?.priceUsd || 0);
        return (
          <div className="fixed inset-0 z-[700] flex items-end justify-center bg-[#191719]/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="automation-payment-title">
            <button type="button" aria-label="Close payment options" className="absolute inset-0" onClick={() => setSelectedPurchaseTemplate(null)} />
            <section className="relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#E7E3E0] bg-white shadow-2xl sm:rounded-2xl">
              <div className="flex items-start justify-between border-b border-[#E7E3E0] p-5">
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-[#F36B0B]">Secure checkout</p><h2 id="automation-payment-title" className="mt-1 text-lg font-semibold text-[#191719]">Choose payment method</h2><p className="mt-1 text-xs text-[#777477]">{selected?.name || 'Automation strategy'} · USD {price.toFixed(2)}</p></div>
                <button type="button" onClick={() => setSelectedPurchaseTemplate(null)} className="rounded-lg border border-[#E7E3E0] px-3 py-2 text-xs font-semibold text-[#191719]">Close</button>
              </div>
              <div className="space-y-3 p-5">
                <button type="button" onClick={() => { const id = selectedPurchaseTemplate; setSelectedPurchaseTemplate(null); void purchaseAutomation(id); }} disabled={purchasingTemplate === selectedPurchaseTemplate || walletBalance < price} className="flex min-h-16 w-full items-center justify-between rounded-xl border border-[#E7E3E0] p-4 text-left hover:border-[#191719] disabled:cursor-not-allowed disabled:opacity-50">
                  <span><span className="block text-sm font-semibold text-[#191719]">Varban wallet balance</span><span className="mt-1 block text-[11px] text-[#777477]">Available USD {walletBalance.toFixed(2)} · charged only after server-side confirmation</span></span>
                  <span className="text-xs font-bold text-[#191719]">{purchasingTemplate === selectedPurchaseTemplate ? 'Processing…' : walletBalance >= price ? 'Pay now' : 'Insufficient'}</span>
                </button>
                <Link href="/client/wallet?tab=deposit&method=mpesa" onClick={() => setSelectedPurchaseTemplate(null)} className="flex min-h-16 items-center justify-between rounded-xl border border-[#E7E3E0] p-4 hover:border-[#F36B0B]">
                  <span><span className="block text-sm font-semibold text-[#191719]">M-PESA</span><span className="mt-1 block text-[11px] text-[#777477]">Top up your wallet with a Safaricom STK prompt, then complete purchase.</span></span><span className="text-xs font-bold text-[#F36B0B]">Continue</span>
                </Link>
                <Link href="/client/wallet?tab=deposit&method=crypto" onClick={() => setSelectedPurchaseTemplate(null)} className="flex min-h-16 items-center justify-between rounded-xl border border-[#E7E3E0] p-4 hover:border-[#F36B0B]">
                  <span><span className="block text-sm font-semibold text-[#191719]">USDT · TRC20 (TRON)</span><span className="mt-1 block text-[11px] text-[#777477]">Submit a blockchain transaction for manual verification, then purchase from your credited wallet.</span></span><span className="text-xs font-bold text-[#F36B0B]">Continue</span>
                </Link>
                <p className="rounded-lg bg-[#F7FBF7] p-3 text-[10px] leading-5 text-[#777477]">External payments are not used to unlock strategies directly. M-Pesa must be confirmed by Safaricom; USDT deposits must be verified by an administrator and credited to your wallet first. This prevents unverified payment claims from granting paid access.</p>
              </div>
            </section>
          </div>
        );
      })()}

      {editorTemplate && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center overflow-y-auto bg-[#191719]/60 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="automation-editor-title" className="my-2 max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto rounded-xl border border-[#E7E3E0] bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E7E3E0] p-5"><div><p className="text-[10px] font-bold uppercase tracking-wider text-[#F36B0B]">{tx("Automation configuration")}</p><h2 id="automation-editor-title" className="mt-1 text-lg font-semibold text-[#191719]">{editing ? 'Edit automation' : editorTemplate.name}</h2><p className="mt-1 text-xs text-[#777477]">{editorTemplate.description}</p></div><button onClick={() => { setEditorTemplate(null); setEditing(null); }} className="rounded-lg border border-[#E7E3E0] px-3 py-2 text-xs font-semibold text-[#191719]">{tx("Close")}</button></div>
            <div className="grid gap-3 p-3 sm:grid-cols-2">
              <label className="sm:col-span-2"><span className={labelClass}>{tx("Automation name")}</span><input value={form.name} onChange={e => setForm(s => ({ ...s, name: e.target.value }))} className={fieldClass} maxLength={60} /></label>
              <label><span className={labelClass}>{tx("Trading terminal")}</span><AppSelect value={form.marketType} onChange={e => { const marketType = e.target.value as AutomationMarket; const first = AVAILABLE_INSTRUMENTS.find(item => marketType === 'derived' ? item.category === 'Synthetic Indices' : item.category !== 'Synthetic Indices'); setForm(s => ({ ...s, marketType, symbol: first?.symbol || s.symbol, stake: marketType === 'derived' ? 1 : 10 })); }} className={fieldClass}><option value="standard" disabled={!editorTemplate.markets.includes('standard')}>{tx("Markets Terminal")}</option><option value="derived" disabled={!editorTemplate.markets.includes('derived')}>{tx("Derived Terminal")}</option></AppSelect></label>
              <label><span className={labelClass}>{tx("Instrument")}</span><AppSelect value={form.symbol} onChange={e => setForm(s => ({ ...s, symbol: e.target.value }))} className={fieldClass}>{symbols.map(item => <option key={item.symbol} value={item.symbol}>{item.symbol} — {item.name}</option>)}</AppSelect></label>
              <label><span className={labelClass}>{tx("Demo stake (USD)")}</span><input type="number" min="1" step="1" value={form.stake} onChange={e => setForm(s => ({ ...s, stake: Number(e.target.value) }))} className={fieldClass} /></label>
              <label><span className={labelClass}>{tx("Automation stake cap (USD)")}</span><input type="number" min="1" max={settings.maxStake} value={form.maxStake} onChange={e => setForm(s => ({ ...s, maxStake: Number(e.target.value) }))} className={fieldClass} /></label>
              <label><span className={labelClass}>{tx("Maximum runs per day")}</span><input type="number" min="1" max="100" value={form.maxDailyRuns} onChange={e => setForm(s => ({ ...s, maxDailyRuns: Number(e.target.value) }))} className={fieldClass} /></label>
              <label><span className={labelClass}>{tx("Cooldown seconds")}</span><input type="number" min="10" max="86400" value={form.cooldownSeconds} onChange={e => setForm(s => ({ ...s, cooldownSeconds: Number(e.target.value) }))} className={fieldClass} /></label>
              {form.marketType === 'standard' && <><label><span className={labelClass}>{tx("Stop loss (%)")}</span><input type="number" min="0" max="50" step="0.1" value={form.stopLossPercent} onChange={e => setForm(s => ({ ...s, stopLossPercent: Number(e.target.value) }))} className={fieldClass} /></label><label><span className={labelClass}>{tx("Take profit (%)")}</span><input type="number" min="0" max="50" step="0.1" value={form.takeProfitPercent} onChange={e => setForm(s => ({ ...s, takeProfitPercent: Number(e.target.value) }))} className={fieldClass} /></label></>}
              <label><span className={labelClass}>{tx("Maximum daily loss (USD)")}</span><input type="number" min="0" max="5000" value={form.maxDailyLoss} onChange={e => setForm(s => ({ ...s, maxDailyLoss: Number(e.target.value) }))} className={fieldClass} /></label>
              <label className="flex items-center gap-2 rounded-lg border border-[#E7E3E0] p-3 text-xs font-semibold text-[#191719]"><input type="checkbox" checked={form.martingaleEnabled} onChange={e => setForm(s => ({ ...s, martingaleEnabled: e.target.checked }))} /> Enable live demo martingale (OFF by default)</label>
              {form.martingaleEnabled && <><label><span className={labelClass}>{tx("Loss multiplier")}</span><input type="number" min="1" max="5" step="0.1" value={form.martingaleMultiplier} onChange={e => setForm(s => ({ ...s, martingaleMultiplier: Number(e.target.value) }))} className={fieldClass} /></label><label><span className={labelClass}>{tx("Maximum martingale steps")}</span><input type="number" min="0" max="10" value={form.maxMartingaleSteps} onChange={e => setForm(s => ({ ...s, maxMartingaleSteps: Number(e.target.value) }))} className={fieldClass} /></label><div className="sm:col-span-2 rounded-lg bg-[#FFFAEB] p-3 text-[11px] text-[#8A4B12]">After a losing settled demo position, the next stake can rise by the selected multiplier. It is capped by the automation/global/instrument maximum stake, available demo balance and daily loss limit. A win or manual pause resets progression.</div></>}
              <label><span className={labelClass}>{tx("Signal evaluation interval")}</span><AppSelect value={form.timeframe} onChange={e => setForm(s => ({ ...s, timeframe: e.target.value }))} className={fieldClass}><option value="tick">{tx("Every price update")}</option><option value="1m">{tx("1 minute")}</option><option value="5m">{tx("5 minutes")}</option><option value="15m">{tx("15 minutes")}</option></AppSelect></label>
              <div className="sm:col-span-2 rounded-lg border border-[#F2D6A5] bg-[#FFFAEB] p-3 text-[11px] leading-5 text-[#8A4B12]">With background mode OFF, prices are evaluated on the matching terminal page. With it ON, the client-wide runner continues across client pages while this browser session stays open. DEMO only; closing the browser stops it. Standard Markets Terminal orders attach the configured stop loss and take profit. Derived contracts settle by duration and do not support these price exits.</div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E7E3E0] p-5"><button onClick={() => { setEditorTemplate(null); setEditing(null); }} className="rounded-lg border border-[#E7E3E0] px-4 py-2.5 text-xs font-semibold text-[#191719]">{tx("Cancel")}</button><button onClick={saveAutomation} disabled={saving} className="rounded-lg bg-[#191719] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : editing ? tx("Save changes") : tx("Add automation")}</button></div>
          </div>
        </div>
      )}
    </AuthedLayout>
  );
}
