'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Camera, MapPin, Mic, RefreshCw, ShieldCheck, ExternalLink, Zap, Loader2, CheckCircle2 } from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Card } from '@/components/ui/card';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientPageText } from '@/app/lib/client-page-translations';
import { useLiveTrading } from '@/app/lib/live-trading';
import { useUser, useDoc, useFirestore } from '@/firebase';
import { cn } from '@/app/lib/utils';

type PermissionKey = 'notifications' | 'geolocation' | 'camera' | 'microphone';
type PermissionStatus = 'granted' | 'denied' | 'prompt' | 'unsupported' | 'unknown';
type PermissionPreferences = Record<PermissionKey, boolean>;

const DEFAULTS: PermissionPreferences = {
  notifications: false,
  geolocation: false,
  camera: false,
  microphone: false,
};

const ITEMS: { key: PermissionKey; label: string; description: string; Icon: typeof Bell }[] = [
  { key: 'notifications', label: 'Notifications', description: 'Receive account, security and trade alerts on this browser when browser permission is granted.', Icon: Bell },
  { key: 'geolocation', label: 'Location', description: 'Optional. Used only for a feature that clearly needs device location, such as adding a precise location to a sign-in record.', Icon: MapPin },
  { key: 'camera', label: 'Camera', description: 'Optional. Used only when you start a supported identity or document capture flow.', Icon: Camera },
  { key: 'microphone', label: 'Microphone', description: 'Optional. Not needed for normal account or trading activity.', Icon: Mic },
];

function getDeviceId() {
  const key = 'varban_security_device_id';
  let id = localStorage.getItem(key) || '';
  if (!/^[a-zA-Z0-9_-]{12,96}$/.test(id)) {
    id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replaceAll('-', '')
      : `device_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

async function readBrowserPermissions(): Promise<Record<PermissionKey, PermissionStatus>> {
  const next: Record<PermissionKey, PermissionStatus> = {
    notifications: 'unsupported', geolocation: 'unsupported', camera: 'unsupported', microphone: 'unsupported',
  };
  if (typeof window === 'undefined') return next;
  next.notifications = 'Notification' in window ? Notification.permission as PermissionStatus : 'unsupported';
  const names: Array<[PermissionKey, PermissionName]> = [
    ['geolocation', 'geolocation'], ['camera', 'camera' as PermissionName], ['microphone', 'microphone' as PermissionName],
  ];
  for (const [key, name] of names) {
    try {
      if (navigator.permissions?.query) {
        const result = await navigator.permissions.query({ name });
        next[key] = result.state as PermissionStatus;
      }
    } catch { next[key] = 'unsupported'; }
  }
  return next;
}

export default function PermissionsTab() {
  const { locale } = useTranslation();
  const tx = (value: string) => clientPageText(locale, value);
  const { user, loading: authLoading } = useUser();
  const db = useFirestore();
  const { data: profile } = useDoc<any>(db, user ? `users/${user.uid}` : null);
  const isAdmin = profile?.status?.role === 'Admin' || profile?.status?.role === 'admin';
  const liveStandard = useLiveTrading('standard');
  const liveDerived = useLiveTrading('derived');

  const [deviceId, setDeviceId] = useState('');
  const [preferences, setPreferences] = useState<PermissionPreferences>(DEFAULTS);
  const [browserStates, setBrowserStates] = useState<Record<PermissionKey, PermissionStatus>>({
    notifications: 'unknown', geolocation: 'unknown', camera: 'unknown', microphone: 'unknown',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<PermissionKey | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [createdAt, setCreatedAt] = useState<number | null>(null);

  const permissionRef = useMemo(
    () => user && db && deviceId ? doc(db, 'users', user.uid, 'devicePreferences', deviceId) : null,
    [user?.uid, db, deviceId],
  );

  const refresh = useCallback(async () => {
    setBrowserStates(await readBrowserPermissions());
  }, []);

  useEffect(() => {
    if (authLoading || !user || !db) return;
    let active = true;
    const load = async () => {
      setLoading(true); setError('');
      try {
        const id = getDeviceId();
        if (!active) return;
        setDeviceId(id);
        const ref = doc(db, 'users', user.uid, 'devicePreferences', id);
        const [snapshot, currentStates] = await Promise.all([getDoc(ref), readBrowserPermissions()]);
        if (!active) return;
        if (snapshot.exists()) {
          const stored = snapshot.data();
          setPreferences({ ...DEFAULTS, ...(stored.preferences || {}) });
          setCreatedAt(Number(stored.createdAt) || null);
          setSavedAt(Number(stored.updatedAt) || null);
        } else {
          setPreferences(DEFAULTS);
          setCreatedAt(null);
          setSavedAt(null);
        }
        setBrowserStates(currentStates);
      } catch {
        if (active) setError('Could not load this device’s saved preferences. Your existing browser permissions have not been changed.');
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [authLoading, user?.uid, db]);

  const save = async () => {
    if (!user || !db || !deviceId || !permissionRef || saving) return;
    setSaving(true); setNotice(''); setError('');
    const now = Date.now();
    try {
      const currentStates = await readBrowserPermissions();
      await setDoc(permissionRef, {
        uid: user.uid,
        deviceId,
        preferences,
        browserPermissions: currentStates,
        createdAt: createdAt || now,
        updatedAt: now,
      }, { merge: true });
      const verified = await getDoc(permissionRef);
      if (!verified.exists()) throw new Error('The saved device preferences could not be verified.');
      const persisted = verified.data();
      setPreferences({ ...DEFAULTS, ...(persisted.preferences || {}) });
      setBrowserStates(currentStates);
      setCreatedAt(Number(persisted.createdAt) || now);
      setSavedAt(Number(persisted.updatedAt) || now);
      setNotice('Your device preferences are saved to your account and will be restored on this browser.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save device preferences. Your changes are still on this screen; please retry.');
    } finally { setSaving(false); }
  };

  const request = async (key: PermissionKey) => {
    setBusy(key); setNotice(''); setError('');
    try {
      if (key === 'notifications') {
        if (!('Notification' in window)) throw new Error('Notifications are not supported by this browser.');
        await Notification.requestPermission();
      } else if (key === 'camera' || key === 'microphone') {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not support media permissions.');
        const stream = await navigator.mediaDevices.getUserMedia(key === 'camera' ? { video: true } : { audio: true });
        stream.getTracks().forEach(track => track.stop());
      } else {
        if (!navigator.geolocation) throw new Error('This browser does not support location access.');
        await new Promise<void>((resolve, reject) => navigator.geolocation.getCurrentPosition(
          () => resolve(),
          reason => reject(new Error(reason.code === 1 ? 'Location permission was not granted.' : reason.message || 'Location could not be determined.')),
          { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
        ));
      }
      const next = await readBrowserPermissions();
      setBrowserStates(next);
      if (next[key] === 'granted') {
        setPreferences(current => ({ ...current, [key]: true }));
        setNotice(`${ITEMS.find(item => item.key === key)?.label} access was granted. Save preferences to keep your choice in your account.`);
      } else {
        setNotice(`${ITEMS.find(item => item.key === key)?.label} permission was not granted. You can change it in browser settings.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Permission request could not be completed.');
      await refresh();
    } finally { setBusy(null); }
  };

  const statusLabel = (status: PermissionStatus) => ({
    granted: 'Allowed by browser', denied: 'Blocked in browser', prompt: 'Not yet decided',
    unsupported: 'Not supported', unknown: 'Checking…',
  }[status]);

  if (authLoading || loading) return <div className="mx-auto max-w-3xl py-12 text-center text-sm text-[#6B7280]">Loading saved device preferences…</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <Card className="space-y-4 border-[#E4E4E4] bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3 border-b border-[#F0F0F0] pb-4">
          <Zap className="mt-0.5 h-5 w-5 text-[#0055FF]" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-[#111827]">{tx('Trading permissions')}</h3>
            <p className="mt-1 text-sm leading-6 text-[#6B7280]">{tx('Manage your opt-in status for real-money execution across all market domains.')}</p>
          </div>
          {isAdmin && <span className="rounded bg-[#0055FF] px-2 py-0.5 text-[8px] font-bold uppercase text-white tracking-widest">Admin</span>}
        </div>
        <div className="divide-y divide-[#F0F0F0]">
          <div className="flex items-center justify-between py-4"><div><p className="text-sm font-semibold text-[#111827]">Standard Markets</p><p className="text-xs text-[#6B7280]">Forex, Crypto and Equities live trading status</p></div><span className={cn("border px-3 py-1 text-[10px] font-bold uppercase rounded-lg", liveStandard.status?.optedIn ? "border-[#16835B] text-[#16835B] bg-[#16835B]/5" : "border-[#E4E4E4] text-[#6B7280] bg-[#F7F7F5]")}>{liveStandard.status?.optedIn ? "Active" : "Not Enabled"}</span></div>
          <div className="flex items-center justify-between py-4"><div><p className="text-sm font-semibold text-[#111827]">Derived Markets</p><p className="text-xs text-[#6B7280]">Synthetic Index live trading status</p></div><span className={cn("border px-3 py-1 text-[10px] font-bold uppercase rounded-lg", liveDerived.status?.optedIn ? "border-[#16835B] text-[#16835B] bg-[#16835B]/5" : "border-[#E4E4E4] text-[#6B7280] bg-[#F7F7F5]")}>{liveDerived.status?.optedIn ? "Active" : "Not Enabled"}</span></div>
        </div>
        <p className="rounded-lg border border-[#E4E4E4] bg-[#F7F7F5] p-3 text-[10px] font-bold uppercase leading-relaxed text-[#6B7280]">Live trading can be enabled directly from the trade terminal after accepting the risk disclosure.</p>
      </Card>

      <Card className="space-y-5 border-[#E4E4E4] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3 border-b border-[#F0F0F0] pb-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-[#374151]" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-[#111827]">{tx('Device permissions')}</h3>
            <p className="mt-1 text-sm leading-6 text-[#6B7280]">Choose which optional device capabilities Varban may request on this browser. These preferences are saved in your account per device; browser permission grants are controlled separately by your browser.</p>
            <p className="mt-1 text-[10px] font-medium text-[#667085]">Device reference: {deviceId ? deviceId.slice(0, 8).toUpperCase() : 'Unavailable'}{savedAt ? ` · Saved ${new Date(savedAt).toLocaleString()}` : ' · Not saved yet'}</p>
          </div>
          <button type="button" onClick={() => void refresh()} aria-label="Refresh browser permissions" className="rounded-lg border border-[#E4E4E4] p-2 text-[#4B5563] hover:bg-[#F9FAFB]"><RefreshCw className="h-4 w-4" /></button>
        </div>
        <div className="divide-y divide-[#F0F0F0]">
          {ITEMS.map(({ key, label, description, Icon }) => (
            <div key={key} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="rounded-lg bg-[#F3F4F6] p-2 text-[#374151]"><Icon className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-[#111827]">{tx(label)}</p><span className="rounded-full border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-medium text-[#4B5563]">{statusLabel(browserStates[key])}</span><span className={cn("text-[10px] font-semibold", preferences[key] ? "text-[#16835B]" : "text-[#667085]")}>{preferences[key] ? 'Preference on' : 'Preference off'}</span></div>
                  <p className="mt-1 text-xs leading-5 text-[#6B7280]">{tx(description)}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[#344054]"><input type="checkbox" checked={preferences[key]} onChange={e => setPreferences(current => ({ ...current, [key]: e.target.checked }))} className="h-4 w-4 accent-[#111827]" />Allow request</label>
                <button type="button" disabled={busy !== null || browserStates[key] === 'granted'} onClick={() => void request(key)} className="min-h-9 rounded-lg border border-[#D1D5DB] px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50">
                  {busy === key ? 'Requesting…' : browserStates[key] === 'granted' ? 'Granted' : 'Request'}
                </button>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => void save()} disabled={saving || !deviceId} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#111827] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#273449] disabled:opacity-50">
          {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : <><CheckCircle2 className="h-4 w-4" /> Save device preferences</>}
        </button>
        {notice && <p role="status" className="rounded-lg border border-[#D1EADF] bg-[#F0FDF4] p-3 text-xs leading-5 text-[#166534]">{notice}</p>}
        {error && <p role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs leading-5 text-[#991B1B]">{error}</p>}
        <div className="border-t border-[#F0F0F0] pt-4">
          <p className="text-xs leading-5 text-[#6B7280]">Saving a preference does not override browser-level permission controls. A browser may still block access, and you can revoke any grant in browser or device settings. No permission is requested automatically.</p>
          <a href="https://support.google.com/chrome/answer/2693767" target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#374151] underline underline-offset-4">Browser permission help <ExternalLink className="h-3 w-3" /></a>
        </div>
      </Card>
    </div>
  );
}
