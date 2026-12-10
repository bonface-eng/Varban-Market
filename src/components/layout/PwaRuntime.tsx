'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

type InstallKind = 'native' | 'ios' | 'mac-safari';
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
};

const DISMISS_KEY = 'varban_install_dismissed_at';
const DISMISS_FOR_MS = 7 * 24 * 60 * 60 * 1000;

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function wasRecentlyDismissed() {
  try {
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(dismissedAt) && Date.now() - dismissedAt < DISMISS_FOR_MS;
  } catch {
    return false;
  }
}

export default function PwaRuntime() {
  const [installKind, setInstallKind] = useState<InstallKind | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const localHttp = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (process.env.NODE_ENV === 'production' && (window.location.protocol === 'https:' || localHttp)) {
      void navigator.serviceWorker?.register('/sw.js', { scope: '/' }).catch((error) => {
        console.warn('Skydale Global Market offline support could not be registered.', error);
      });
    }

    if (isStandalone() || wasRecentlyDismissed()) return;

    const ua = navigator.userAgent;
    const platform = navigator.platform || '';
    const ios = /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const macSafari = /Macintosh/.test(ua) && /Safari/.test(ua) && !/(Chrome|Chromium|Edg|OPR)/.test(ua);
    if (ios) setInstallKind('ios');
    else if (macSafari) setInstallKind('mac-safari');

    const showAfterDelay = window.setTimeout(() => setVisible(true), 6000);
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
      setInstallKind('native');
      setVisible(true);
    };
    const handleInstalled = () => {
      setVisible(false);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.clearTimeout(showAfterDelay);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setVisible(false);
  };

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === 'accepted') setVisible(false);
    setInstallPrompt(null);
  };

  if (!visible || !installKind) return null;

  return (
    <aside className="vm-install-wrap" aria-live="polite">
      <section
        role="dialog"
        aria-modal="false"
        aria-labelledby="vm-install-title"
        aria-describedby="vm-install-description"
        className="vm-install-card"
      >
        <div className="vm-install-heading">
          <span className="vm-install-icon" aria-hidden="true"><Download size={17} /></span>
          <div className="min-w-0 flex-1">
            <h2 id="vm-install-title">Install Skydale Global Market</h2>
            <p id="vm-install-description">
              {installKind === 'ios' ? 'Tap Share, then Add to Home Screen.' :
                installKind === 'mac-safari' ? 'In Safari, choose File, then Add to Dock.' :
                  'Open your markets from an app shortcut.'}
            </p>
          </div>
          <button type="button" className="vm-install-close" onClick={dismiss} aria-label="Not now">
            <X size={17} />
          </button>
        </div>
        {installKind === 'ios' && (
          <p className="vm-install-ios-step">
            <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none">
              <path d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M4 10.5v5A1.5 1.5 0 005.5 17h9a1.5 1.5 0 001.5-1.5v-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Share <span aria-hidden="true">›</span> Add to Home Screen
          </p>
        )}
        <div className="vm-install-actions">
          {installKind === 'native' && (
            <button type="button" className="vm-install-primary" onClick={install}>Install app</button>
          )}
          <button type="button" className="vm-install-secondary" onClick={dismiss}>Not now</button>
        </div>
      </section>
    </aside>
  );
}
