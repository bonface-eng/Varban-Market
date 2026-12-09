'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';

interface AlertItem { key: string; labelKey: string; descriptionKey: string; }
const ALERT_ITEMS: AlertItem[] = [
  { key: 'newTrades', labelKey: 'newTrades', descriptionKey: 'alertNewTradesDesc' },
  { key: 'withdrawSuccess', labelKey: 'withdrawSuccess', descriptionKey: 'alertWithdrawSuccessDesc' },
  { key: 'securityAlerts', labelKey: 'securityAlerts', descriptionKey: 'alertSecurityDesc' },
  { key: 'systemStatus', labelKey: 'systemStatus', descriptionKey: 'alertSystemStatusDesc' }
];
const DEFAULTS = { newTrades: true, withdrawSuccess: true, securityAlerts: true, systemStatus: true };

export default function AlertsTab() {
  const { user } = useUser();
  const { locale } = useTranslation();
  const db = useFirestore();
  const [preferences, setPreferences] = useState<Record<string, boolean>>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function loadAlerts() {
      if (!user?.uid || !db) { setLoading(false); return; }
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        const stored = snap.exists() ? snap.data()?.preferences?.alerts : null;
        if (active) setPreferences({ ...DEFAULTS, ...(stored || {}) });
      } catch {
        if (active) setMessage('alertLoadFailed');
      } finally { if (active) setLoading(false); }
    }
    loadAlerts();
    return () => { active = false; };
  }, [user?.uid, db]);

  const toggleAlert = async (key: string, checked: boolean) => {
    if (!user?.uid || !db || savingKey) return;
    const previous = preferences;
    const next = { ...preferences, [key]: checked };
    setPreferences(next);
    setSavingKey(key);
    setMessage('');
    try {
      await setDoc(doc(db, 'users', user.uid), { preferences: { alerts: next } }, { merge: true });
      setMessage('alertSaved');
    } catch {
      setPreferences(previous);
      setMessage('alertSaveFailed');
    } finally { setSavingKey(null); }
  };

  if (loading) return <div className="p-12 text-center text-[#788596]">{c(locale, 'syncAlerts')}</div>;

  return <div className="mx-auto max-w-3xl py-4">
    <Card className="space-y-5 border-[#DDE8DF] bg-white p-6 shadow-sm sm:p-8">
      <div><h3 className="text-sm font-semibold text-[#172B45]">{c(locale, "alertPreferencesTitle")}</h3><p className="mt-1 text-sm leading-6 text-[#788596]">{c(locale, "alertPreferencesDesc")}</p></div>
      <div className="divide-y divide-[#F0F0F0]">
        {ALERT_ITEMS.map(item => {
          const checked = preferences[item.key] ?? true;
          return <div key={item.key} className="flex items-center justify-between gap-4 py-4">
            <div><p className="text-sm font-medium text-[#172B45]">{c(locale, item.labelKey)}</p><p className="mt-1 text-xs leading-5 text-[#788596]">{c(locale, item.descriptionKey)}</p></div>
            <label className="flex shrink-0 items-center gap-2"><span className="sr-only">{item.labelKey}</span><input type="checkbox" checked={checked} disabled={savingKey !== null} onChange={e=>toggleAlert(item.key,e.target.checked)} className="h-5 w-5 accent-[#172B45]" />{savingKey === item.key && <Loader2 className="h-4 w-4 animate-spin text-[#788596]" />}</label>
          </div>;
        })}
      </div>
      {message && <p role="status" className="flex items-center gap-2 border-t border-[#F0F0F0] pt-4 text-xs text-[#788596]"><CheckCircle2 className="h-4 w-4 shrink-0" />{c(locale, message)}</p>}
    </Card>
  </div>;
}
