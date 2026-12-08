'use client';

import { useEffect } from 'react';
type SessionUser = { getIdToken: (forceRefresh?: boolean) => Promise<string> };

/** Registers a signed-in browser with the account security inventory.
 * IP and approximate network location are resolved by the server; precise
 * browser geolocation is never requested here.
 */
export default function DeviceSessionTracker({ user }: { user: SessionUser | null | undefined }) {
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const register = async () => {
      try {
        let id = localStorage.getItem('varban_security_device_id') || '';
        if (!/^[a-zA-Z0-9_-]{12,96}$/.test(id)) {
          id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID().replaceAll('-', '')
            : `device_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
          localStorage.setItem('varban_security_device_id', id);
        }
        const last = Number(localStorage.getItem('varban_security_device_sync') || 0);
        if (Date.now() - last < 5 * 60 * 1000) return;
        const token = await user.getIdToken();
        const response = await fetch('/api/account/security/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            action: 'register', sessionId: id,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            language: navigator.language,
          }),
          cache: 'no-store',
        });
        if (response.ok && !cancelled) localStorage.setItem('varban_security_device_sync', String(Date.now()));
      } catch (error) {
        // Device inventory is a secondary security feature and must not block sign-in.
        console.warn('[Device security] Could not refresh this device record:', error);
      }
    };
    void register();
    return () => { cancelled = true; };
  }, [user]);
  return null;
}
