'use client';

import { useCallback, useEffect, useState } from 'react';
import { useUser } from '@/lib/supabase/use-user';
import { Check, Clock3, Laptop, Loader2, MapPin, MapPinCheck, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';

type DeviceSession = {
  id: string;
  deviceName?: string;
  os?: string;
  browser?: string;
  ip?: string;
  location?: { city?: string; region?: string; country?: string; label?: string };
  preciseLocation?: { latitude: number; longitude: number; accuracy?: number } | null;
  locationSource?: string;
  timezone?: string;
  lastActive?: string | null;
  isTrustedDevice?: boolean;
  isTrustedLocation?: boolean;
  trustedLocationLabel?: string;
};
const panel = 'rounded-xl border border-[#E7E3E0] bg-white';

export default function DeviceSecurityPanel() {
  const { user } = useUser();
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [currentId, setCurrentId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [locationState, setLocationState] = useState<'unknown' | 'granted' | 'denied' | 'unsupported'>('unknown');

  const request = useCallback(async (action: string, sessionId: string, extra: Record<string, unknown> = {}) => {
    if (!user) throw new Error('Sign in again to manage device security.');
    const token = await user.getIdToken();
    const response = await fetch('/api/account/security/sessions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, sessionId, ...extra }), cache: 'no-store',
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || 'Could not update device security.');
    return body;
  }, [user]);

  const refresh = useCallback(async (id?: string) => {
    if (!user) return;
    const token = await user.getIdToken();
    const response = await fetch('/api/account/security/sessions', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || 'Could not load signed-in devices.');
    setSessions(Array.isArray(body.sessions) ? body.sessions : []);
    if (id) setCurrentId(id);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const start = async () => {
      setLoading(true); setError('');
      try {
        let id = '';
        try {
          id = localStorage.getItem('varban_security_device_id') || '';
          if (!/^[a-zA-Z0-9_-]{12,96}$/.test(id)) {
            id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
              ? crypto.randomUUID().replaceAll('-', '')
              : `device_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
            localStorage.setItem('varban_security_device_id', id);
          }
        } catch {
          id = `device_${user.uid.slice(0, 8)}_${Date.now().toString(36)}`;
        }
        const token = await user.getIdToken();
        const response = await fetch('/api/account/security/sessions', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ action: 'register', sessionId: id, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, language: navigator.language }),
          cache: 'no-store',
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || 'Could not register this device.');
        if (!cancelled) { setCurrentId(id); await refresh(id); }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Device security is unavailable.');
      } finally { if (!cancelled) setLoading(false); }
    };
    void start();
    return () => { cancelled = true; };
  }, [user, refresh]);

  const shareLocation = async () => {
    if (!currentId) return;
    if (!navigator.geolocation) { setLocationState('unsupported'); setNotice('This browser does not support device location. IP-based location may still be available.'); return; }
    setBusy(currentId); setNotice('Waiting for your location permission…'); setError('');
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        await request('register', currentId, {
          location: { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy },
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, language: navigator.language,
        });
        setLocationState('granted'); setNotice('Your device location was saved for account security.'); await refresh(currentId);
      } catch (err) { setError(err instanceof Error ? err.message : 'Could not save your location.'); }
      finally { setBusy(''); }
    }, err => {
      setBusy('');
      setLocationState(err.code === err.PERMISSION_DENIED ? 'denied' : 'unknown');
      setNotice(err.code === err.PERMISSION_DENIED ? 'Location permission was declined. You can enable it in your browser settings.' : 'Location could not be determined. IP-based location may still be available.');
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  };

  const toggle = async (session: DeviceSession, kind: 'device' | 'location') => {
    setBusy(session.id); setError(''); setNotice('');
    try {
      await request(kind === 'device' ? 'trust-device' : 'trust-location', session.id, {
        value: !(kind === 'device' ? session.isTrustedDevice : session.isTrustedLocation),
        locationLabel: session.location?.label || 'Saved location',
      });
      await refresh(currentId);
      setNotice(kind === 'device' ? 'Trusted device setting updated.' : 'Trusted location setting updated.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update trust settings.'); }
    finally { setBusy(''); }
  };

  const remove = async (session: DeviceSession) => {
    if (!window.confirm('Remove this saved device record? This does not remotely sign the device out.')) return;
    setBusy(session.id);
    try { await request('remove-device', session.id); await refresh(currentId); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not remove this device record.'); }
    finally { setBusy(''); }
  };

  return <section className={panel + ' overflow-hidden'}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E3E0] bg-[#F8F4EF] p-5">
      <div className="flex items-center gap-3"><Laptop className="h-5 w-5 text-[#191719]"/><div><h3 className="text-sm font-semibold text-[#191719]">Signed-in devices</h3><p className="mt-1 text-xs text-[#777477]">Review browsers and devices that have used this account.</p></div></div>
      <button type="button" onClick={() => refresh(currentId).catch(err => setError(err.message))} className="inline-flex items-center gap-2 rounded-lg border border-[#E7E3E0] bg-white px-3 py-2 text-xs font-semibold text-[#191719]"><RefreshCw className="h-3.5 w-3.5"/>Refresh</button>
    </div>
    <div className="space-y-4 p-5">
      <div className="flex flex-col gap-3 rounded-xl border border-[#E7E3E0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#777477]"/><div><p className="text-sm font-semibold text-[#191719]">Share device location</p><p className="mt-1 max-w-2xl text-xs leading-5 text-[#777477]">Allow browser location to add a more accurate location to this sign-in record. If you decline, we can still show an approximate location inferred from your IP address where the network provides it.</p></div></div>
        <button type="button" onClick={shareLocation} disabled={!currentId || !!busy} className="shrink-0 rounded-lg bg-[#191719] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{busy === currentId ? 'Saving…' : locationState === 'granted' ? 'Update location' : 'Enable location'}</button>
      </div>
      {notice && <p role="status" className="rounded-lg bg-[#F8F4EF] p-3 text-xs text-[#191719]">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-[#FCEEEE] p-3 text-xs text-[#C43D3D]">{error}</p>}
      {loading ? <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#777477]"><Loader2 className="h-4 w-4 animate-spin"/>Loading devices…</div> : sessions.length === 0 ? <p className="py-8 text-center text-sm text-[#777477]">No device records yet. Refresh this page to register the current device.</p> : <div className="space-y-3">{sessions.map(session => {
        const isCurrent = session.id === currentId;
        const trustedLocation = session.isTrustedLocation;
        return <article key={session.id} className="rounded-xl border border-[#E7E3E0] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 gap-3"><div className="rounded-lg bg-[#F8F4EF] p-2">{/Phone|iOS|Android/i.test(session.deviceName || '') ? <Smartphone className="h-5 w-5 text-[#777477]"/> : <Laptop className="h-5 w-5 text-[#777477]"/>}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-semibold text-[#191719]">{session.deviceName || 'Unknown device'}</h4>{isCurrent && <span className="rounded-full bg-[#EAF5F0] px-2 py-0.5 text-[10px] font-semibold text-[#F36B0B]">This device</span>}{session.isTrustedDevice && <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF4FF] px-2 py-0.5 text-[10px] font-semibold text-[#F36B0B]"><ShieldCheck className="h-3 w-3"/>Trusted device</span>}</div><p className="mt-1 text-xs text-[#777477]">{session.os || 'Unknown OS'} · {session.browser || 'Browser'} · {session.timezone || 'Time zone unavailable'}</p></div></div>
            <button type="button" onClick={() => remove(session)} disabled={!!busy} className="text-xs font-semibold text-[#C43D3D] underline underline-offset-2 disabled:opacity-50">Remove record</button>
          </div>
          <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg bg-[#F8F4EF] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-[#777477]">IP address</p><p className="mt-1 font-mono text-[#191719]">{session.ip || 'Unavailable'}</p></div>
            <div className="rounded-lg bg-[#F8F4EF] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-[#777477]">Approximate location</p><p className="mt-1 text-[#191719]">{session.location?.label || 'Unavailable'}{session.locationSource === 'device-permission' ? ' · device location shared' : ' · IP estimate'}</p>{session.preciseLocation && <p className="mt-1 text-[10px] text-[#777477]">Device coordinates saved (±{Math.round(session.preciseLocation.accuracy || 0)} m)</p>}</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" role="switch" aria-checked={!!session.isTrustedDevice} onClick={() => toggle(session, 'device')} disabled={!!busy} className="inline-flex items-center gap-3 rounded-lg border border-[#E7E3E0] px-3 py-2 text-xs font-semibold text-[#191719] disabled:opacity-50"><span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${session.isTrustedDevice ? 'bg-[#F36B0B]' : 'bg-[#E7E3E0]'}`}><span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${session.isTrustedDevice ? 'translate-x-4' : 'translate-x-0'}`}/></span><span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5"/>{session.isTrustedDevice ? 'Trusted device' : 'Trust this device'}</span></button>
            <button type="button" role="switch" aria-checked={!!trustedLocation} onClick={() => toggle(session, 'location')} disabled={!!busy || (!(session.location?.label && session.location.label !== 'Location unavailable') && !session.preciseLocation)} className="inline-flex items-center gap-3 rounded-lg border border-[#E7E3E0] px-3 py-2 text-xs font-semibold text-[#191719] disabled:opacity-40"><span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${trustedLocation ? 'bg-[#F36B0B]' : 'bg-[#E7E3E0]'}`}><span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${trustedLocation ? 'translate-x-4' : 'translate-x-0'}`}/></span><span className="inline-flex items-center gap-1.5"><MapPinCheck className="h-3.5 w-3.5"/>{trustedLocation ? 'Trusted location' : 'Trust this location'}</span></button>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-[#777477]"><Clock3 className="h-3 w-3"/>Last seen {session.lastActive ? new Date(session.lastActive).toLocaleString() : 'recently'}</p>
        </article>;
      })}</div>}
      <p className="rounded-lg border border-[#E7E3E0] bg-[#F8F4EF] p-3 text-[11px] leading-5 text-[#777477]">IP locations are approximate and can be affected by mobile networks, VPNs and internet providers. Trusted labels help you recognise familiar sign-ins; they do not bypass two-step verification or automatically block a new sign-in. Removing a device removes its security inventory record; it does not remotely end the signed-in account session.</p>
    </div>
  </section>;
}
