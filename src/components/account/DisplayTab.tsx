'use client';

import AppSelect from '@/components/ui/app-select';

/**
 * @fileOverview Institutional Settings Workspace .
 * Handles global preferences for Currency, Language, and Timezone.
 */

import React, { useState, useEffect } from 'react';
import { DollarSign, Globe, Clock, SunMoon } from 'lucide-react';
import ThemeToggle from '@/components/ui/theme-toggle';
import { Card } from '@/components/ui/card';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';
import StatusDialog, { DialogStatus } from '@/components/shared/StatusDialog';

const TIMEZONES = [
  { label: "UTC -08:00 (PT)", value: "UTC-8" },
  { label: "UTC -05:00 (ET)", value: "UTC-5" },
  { label: "UTC +00:00 (GMT)", value: "UTC+0" },
  { label: "UTC +01:00 (CET)", value: "UTC+1" },
  { label: "UTC +08:00 (HKT)", value: "UTC+8" }
];

export default function DisplayTab() {
  const { user } = useUser();
  const db = useFirestore();
  const { setLocale, locale } = useTranslation();
  
  const [form, setForm] = useState({
    currency: 'USD',
    language: 'ENGLISH',
    timezone: 'UTC+0'
  });
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  
  const [dialog, setDialog] = useState<{ status: DialogStatus; title: string; message: string }>({
    status: null,
    title: '',
    message: ''
  });

  useEffect(() => {
    async function loadSettings() {
      if (!user?.uid || !db) return;
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        const data: any = snap.exists() ? snap.data() : null;
        if (data) {
          setForm({
            currency: data?.currency || 'USD',
            language: data?.preferences?.language || 'ENGLISH',
            timezone: data?.preferences?.timezone || 'UTC+0'
          });
        }
      } catch (e) {
        console.error("Display Settings Load Error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, [user?.uid, db]);

  const handleSave = async () => {
    if (!user?.uid || !db || isSaving) return;
    setIsSaving(true);
    
    try {
      await setDoc(doc(db, 'users', user.uid), {
        currency: form.currency,
        preferences: {
          language: form.language,
          timezone: form.timezone
        }
      }, { merge: true });

      const codes: Record<string, any> = { ENGLISH: 'en', FRENCH: 'fr', SPANISH: 'es', PORTUGUESE: 'pt', CHINESE: 'zh-CN' };
      if (codes[form.language]) setLocale(codes[form.language]);
      try { localStorage.setItem('varban_timezone', form.timezone); } catch {}

      setDialog({
        status: 'success',
        title: c(locale, 'preferencesSavedTitle'),
        message: c(locale, 'preferencesSavedMessage')
      });
    } catch (e: any) {
      setDialog({
        status: 'error',
        title: c(locale, 'preferencesFailedTitle'),
        message: c(locale, 'preferencesFailedMessage')
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) return <div className="p-12 text-center text-[#788596] font-mono animate-pulse">{c(locale, "accessingPreferences")}</div>;

  return (
    <div className="max-w-2xl mx-auto py-4">
      <StatusDialog 
        status={dialog.status} 
        title={dialog.title} 
        message={dialog.message} 
        onClose={() => setDialog({ ...dialog, status: null })} 
      />

      <Card className="bg-white border-[#DDE8DF] p-10 shadow-sm space-y-10">
        <div className="space-y-0 divide-y divide-[#F0F8F2]">
          {/* CURRENCY SELECTOR */}
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center gap-4">
              <DollarSign className="w-4 h-4 text-[#788596]" />
              <span className="text-[11px] font-bold text-[#172B45] uppercase tracking-widest">{c(locale, "currency").toUpperCase()}</span>
            </div>
            <div className="relative group">
              <AppSelect 
                value={form.currency} 
                onChange={(e) => setForm({...form, currency: e.target.value})}
                className="w-auto min-w-[120px] rounded-lg border border-[#DDE8DF] bg-white px-3 py-2 text-[10px] font-bold text-[#172B45] uppercase tracking-widest outline-none cursor-pointer"
              >
                <option value="USD">USD</option>
                <option value="KES">KES</option>
                <option value="GBP">GBP</option>
                <option value="JPY">JPY</option>
                <option value="AUD">AUD</option>
                <option value="CAD">CAD</option>
                <option value="CHF">CHF</option>
                <option value="EUR">EUR</option>
                <option value="NGN">NGN</option>
                <option value="GHS">GHS</option>
              </AppSelect>
              
            </div>
          </div>

          {/* LANGUAGE SELECTOR */}
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center gap-4">
              <Globe className="w-4 h-4 text-[#788596]" />
              <span className="text-[11px] font-bold text-[#172B45] uppercase tracking-widest">{c(locale, "language").toUpperCase()}</span>
            </div>
            <div className="relative group">
              <AppSelect 
                value={form.language} 
                onChange={(e) => setForm({...form, language: e.target.value})}
                className="w-auto min-w-[120px] rounded-lg border border-[#DDE8DF] bg-white px-3 py-2 text-[10px] font-bold text-[#172B45] uppercase tracking-widest outline-none cursor-pointer"
              >
                <option value="ENGLISH">ENGLISH</option>
                <option value="FRENCH">FRANÇAIS</option>
                <option value="SPANISH">ESPAÑOL</option>
                <option value="PORTUGUESE">PORTUGUÊS</option>
                <option value="CHINESE">简体中文</option>
              </AppSelect>
              
            </div>
          </div>

          {/* TIMEZONE SELECTOR */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-6">
            <div className="flex items-center gap-4">
              <Clock className="w-4 h-4 text-[#788596]" />
              <span className="text-[11px] font-bold text-[#172B45] uppercase tracking-widest">{c(locale, "timezone").toUpperCase()}</span>
            </div>
            <div className="relative group">
              <AppSelect 
                value={form.timezone} 
                onChange={(e) => setForm({...form, timezone: e.target.value})}
                className="w-auto min-w-[120px] rounded-lg border border-[#DDE8DF] bg-white px-3 py-2 text-[10px] font-bold text-[#172B45] uppercase tracking-widest outline-none cursor-pointer"
              >
                {TIMEZONES.map(tz => (
                  <option key={tz.value} value={tz.value}>{tz.label}</option>
                ))}
              </AppSelect>
              
            </div>
          </div>

          {/* THEME SWITCHER */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-6">
            <div className="flex items-center gap-4">
              <SunMoon className="w-4 h-4 text-[#788596]" />
              <span className="text-[11px] font-bold text-[#172B45] uppercase tracking-widest">THEME</span>
            </div>
            <ThemeToggle variant="segmented" className="w-full sm:w-auto min-w-[210px]" />
          </div>
        </div>

        <button 
          onClick={handleSave}
          disabled={isSaving}
          className="w-full bg-[#172B45] text-white py-5 text-[11px] font-bold uppercase tracking-[0.25em] transition-all hover:bg-[#161616] disabled:opacity-40 shadow-md"
        >
          {isSaving ? "SYNCING..." : "SAVE SETTINGS"}
        </button>
      </Card>
    </div>
  );
}