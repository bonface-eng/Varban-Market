'use client';

import AppSelect from '@/components/ui/app-select';

import { useEffect, useState } from 'react';
import { CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { Card } from '@/components/ui/card';
import { useUser, useFirestore, useDoc } from '@/firebase';
import StatusDialog, { DialogStatus } from '@/components/shared/StatusDialog';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientPageText } from '@/app/lib/client-page-translations';

type OrderType = 'MARKET' | 'LIMIT' | 'STOP';
type Side = 'BUY' | 'SELL';

const fieldClass = 'w-full rounded-lg border border-[#E4E4E4] bg-white px-4 py-3 text-sm text-[#111827] outline-none focus:border-[#111827]';

export default function TradingPreferencesTab() {
  const { locale } = useTranslation();
  const tx = (text: string) => clientPageText(locale, text);
  const { user } = useUser();
  const db = useFirestore();
  const { data: profile, loading } = useDoc<any>(db, user ? `users/${user.uid}` : null);
  const [defaultStake, setDefaultStake] = useState('50');
  const [defaultOrderType, setDefaultOrderType] = useState<OrderType>('MARKET');
  const [defaultSide, setDefaultSide] = useState<Side>('BUY');
  const [confirmOrders, setConfirmOrders] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<{status: DialogStatus; title: string; message: string}>({status:null,title:'',message:''});

  useEffect(() => {
    const p = profile?.preferences?.trading;
    if (!p) return;
    setDefaultStake(String(p.defaultStake ?? 50));
    setDefaultOrderType(['MARKET','LIMIT','STOP'].includes(p.defaultOrderType) ? p.defaultOrderType : 'MARKET');
    setDefaultSide(p.defaultSide === 'SELL' ? 'SELL' : 'BUY');
    setConfirmOrders(p.confirmOrders !== false);
  }, [profile]);

  const save = async () => {
    const amount = Number(defaultStake);
    if (!user || !db || saving) return;
    if (!Number.isFinite(amount) || amount < 1 || amount > 5000) {
      setDialog({status:'error',title:tx("Check your default amount"),message:tx("Enter an amount between ' and $5,000. Each market may have a different minimum or maximum.")});
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, 'users', user.uid), {
        preferences: { trading: { defaultStake: amount, defaultOrderType, defaultSide, confirmOrders } }
      }, { merge: true });
      setDialog({status:'success',title:tx("Trading preferences saved"),message:tx("Your default order settings are saved to your account and will be used by supported trading tickets.")});
    } catch {
      setDialog({status:'error',title:tx("Could not save settings"),message:tx("Your trading preferences were not saved. Check your connection and try again.")});
    } finally { setSaving(false); }
  };

  if (loading) return <div className="p-10 text-center text-sm text-[#6B7280]">{tx("Loading trading preferences…")}</div>;

  return <div className="mx-auto max-w-3xl space-y-5">
    <StatusDialog status={dialog.status} title={dialog.title} message={dialog.message} onClose={() => setDialog(v => ({...v,status:null}))} />
    <Card className="space-y-6 border-[#E4E4E4] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-start gap-3 border-b border-[#F0F0F0] pb-5">
        <SlidersHorizontal className="mt-0.5 h-5 w-5 text-[#374151]" />
        <div><h3 className="text-sm font-semibold text-[#111827]">{tx("Default order settings")}</h3><p className="mt-1 text-sm leading-6 text-[#6B7280]">{tx("Choose the starting values shown when you open a supported trading ticket. You can still change them before placing an order.")}</p></div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="space-y-2"><span className="block text-sm font-medium text-[#374151]">{tx("Default trade amount (USD)")}</span><input className={fieldClass} type="number" min="1" max="5000" step="1" inputMode="decimal" value={defaultStake} onChange={e=>setDefaultStake(e.target.value)} /><span className="block text-xs text-[#6B7280]">{tx("This is a starting amount, not a spending limit. Market limits and your available balance still apply.")}</span></label>
        <label className="space-y-2"><span className="block text-sm font-medium text-[#374151]">{tx("Default order type")}</span><AppSelect className={fieldClass} value={defaultOrderType} onChange={e=>setDefaultOrderType(e.target.value as OrderType)}><option value="MARKET">{tx("Market")}</option><option value="LIMIT">{tx("Limit")}</option><option value="STOP">{tx("Stop")}</option></AppSelect><span className="block text-xs text-[#6B7280]">{tx("You can select a different order type for each trade.")}</span></label>
        <label className="space-y-2"><span className="block text-sm font-medium text-[#374151]">{tx("Default trade direction")}</span><AppSelect className={fieldClass} value={defaultSide} onChange={e=>setDefaultSide(e.target.value as Side)}><option value="BUY">{tx("Buy")}</option><option value="SELL">{tx("Sell")}</option></AppSelect></label>
      </div>
      <div className="flex items-start justify-between gap-4 rounded-xl border border-[#E4E4E4] p-4">
        <div><p className="text-sm font-medium text-[#111827]">{tx("Confirm before placing an order")}</p><p className="mt-1 text-xs leading-5 text-[#6B7280]">{tx("Show a final confirmation before a supported trading ticket sends an order.")}</p></div>
        <input aria-label={tx("Confirm before placing an order")} type="checkbox" checked={confirmOrders} onChange={e=>setConfirmOrders(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#111827]" />
      </div>
      <button type="button" onClick={save} disabled={saving} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#111827] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#273449] disabled:opacity-50">{saving ? tx("Saving…") : <><CheckCircle2 className="h-4 w-4" /> Save trading preferences</>}</button>
    </Card>
  </div>;
}
