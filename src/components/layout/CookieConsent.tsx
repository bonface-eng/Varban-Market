'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useUser, useFirestore, useDoc } from '@/firebase';
import { useTranslation } from '@/app/lib/i18n-context';
import { marketingCopy as m } from '@/app/lib/marketing-copy';

type CookiePreferences = {
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  marketing: boolean;
};

const CONSENT_VERSION = '2026-11-04-v2';
const STORAGE_KEY = 'varban_cookie_preferences_v2';

const DEFAULT_PREFERENCES: CookiePreferences = {
  necessary: true,
  preferences: false,
  analytics: false,
  marketing: false,
};

function readSavedPreferences(): CookiePreferences | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    if (parsed?.version !== CONSENT_VERSION || !parsed?.preferences) return null;
    return {
      necessary: true,
      preferences: parsed.preferences.preferences === true,
      analytics: parsed.preferences.analytics === true,
      marketing: parsed.preferences.marketing === true,
    };
  } catch {
    return null;
  }
}

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [choices, setChoices] = useState<CookiePreferences>(DEFAULT_PREFERENCES);
  const [isSaving, setIsSaving] = useState(false);
  const { locale } = useTranslation();
  const { user } = useUser();
  const db = useFirestore();
  const { data: profile } = useDoc<any>(db, user ? `users/${user.uid}` : null);

  useEffect(() => {
    const openFromAccount = () => {
      setChoices(readSavedPreferences() ?? DEFAULT_PREFERENCES);
      setShowPreferences(true);
      setIsVisible(true);
    };
    window.addEventListener('varban:cookie-preferences-open', openFromAccount);
    return () => window.removeEventListener('varban:cookie-preferences-open', openFromAccount);
  }, []);

  useEffect(() => {
    const stored = readSavedPreferences();
    if (stored) {
      setChoices(stored);
      setIsVisible(false);
      return;
    }

    if (profile?.compliance?.cookiePreferencesVersion === CONSENT_VERSION) {
      const serverChoices = profile.compliance.cookiePreferences;
      const restored: CookiePreferences = {
        necessary: true,
        preferences: serverChoices?.preferences === true,
        analytics: serverChoices?.analytics === true,
        marketing: serverChoices?.marketing === true,
      };
      setChoices(restored);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: CONSENT_VERSION,
        preferences: restored,
        savedAt: profile.compliance.cookieConsentAt?.toDate?.()?.toISOString?.() || null,
      }));
      setIsVisible(false);
      return;
    }

    const timer = window.setTimeout(() => setIsVisible(true), 900);
    return () => window.clearTimeout(timer);
  }, [profile]);

  const savePreferences = async (next: CookiePreferences) => {
    setIsSaving(true);
    const savedAt = new Date().toISOString();
    const summary = next.preferences && next.analytics && next.marketing
      ? 'Accepted'
      : !next.preferences && !next.analytics && !next.marketing
        ? 'Necessary only'
        : 'Customised';

    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: CONSENT_VERSION,
      preferences: next,
      savedAt,
    }));
    setChoices(next);
    setIsVisible(false);
    setShowPreferences(false);

    if (user && db) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          'compliance.cookieConsent': summary,
          'compliance.cookiePreferences': next,
          'compliance.cookiePreferencesVersion': CONSENT_VERSION,
          'compliance.cookieConsentAt': serverTimestamp(),
        });
      } catch (error) {
        // The local choice remains saved if the account record cannot be updated.
        console.warn('Cookie preferences were saved on this device but not synced to the account.', error);
      }
    }
    setIsSaving(false);
  };

  const updateChoice = (key: keyof Omit<CookiePreferences, 'necessary'>, value: boolean) => {
    setChoices(current => ({ ...current, [key]: value }));
  };

  if (!isVisible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[env(safe-area-inset-bottom)] z-[1100] p-3 sm:bottom-0 sm:p-5">
      <section
        aria-label="Cookie preferences"
        aria-describedby="cookie-consent-description"
        className="cookie-consent-panel pointer-events-auto mx-auto max-h-[min(70dvh,calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1.5rem))] w-full max-w-5xl touch-pan-y overflow-x-hidden overflow-y-auto overscroll-y-auto rounded-2xl border border-[#E7E3E0] bg-white shadow-[0_20px_70px_rgba(15,23,42,0.18)] animate-in slide-in-from-bottom-6 duration-300"
      >
        <div className="cookie-consent-content p-4 sm:p-7">
          <div className="cookie-consent-copy flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <p className="cookie-consent-eyebrow mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#777477]">
                Your privacy
              </p>
              <h2 className="cookie-consent-heading text-lg font-semibold tracking-tight text-[#191719] sm:text-2xl">
                Choose which cookies we can use
              </h2>
              <p id="cookie-consent-description" className="cookie-consent-description mt-2 line-clamp-2 max-w-3xl text-sm leading-5 text-[#777477] sm:line-clamp-none sm:leading-6">
                {m(locale, 'cookieBody')} Essential cookies are always on because the site needs them to work and keep your account secure. You can choose whether to allow the other categories.
              </p>
              <Link
                href="/terms/privacy"
                className="cookie-consent-policy mt-2 inline-flex text-sm font-medium text-[#191719] underline decoration-[#9CA3AF] underline-offset-4 hover:text-black sm:mt-3"
              >
                {m(locale, 'reviewPrivacy')}
              </Link>
            </div>

            <div className="cookie-consent-actions grid w-full grid-cols-2 gap-2 sm:flex sm:flex-row lg:w-auto lg:min-w-[190px] lg:flex-col">
              <button
                type="button"
                onClick={() => savePreferences({ necessary: true, preferences: true, analytics: true, marketing: true })}
                disabled={isSaving}
                className="cookie-consent-action min-h-11 rounded-lg bg-[#F36B0B] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#D95800] disabled:opacity-60"
              >
                Accept all
              </button>
              <button
                type="button"
                onClick={() => savePreferences(DEFAULT_PREFERENCES)}
                disabled={isSaving}
                className="cookie-consent-action min-h-11 rounded-lg border border-[#E7E3E0] bg-white px-5 py-3 text-sm font-semibold text-[#191719] transition hover:bg-[#F7FBF8] disabled:opacity-60"
              >
                Reject optional
              </button>
              <button
                type="button"
                onClick={() => setShowPreferences(value => !value)}
                aria-expanded={showPreferences}
                className="cookie-consent-action col-span-2 min-h-11 rounded-lg px-5 py-2 text-sm font-semibold text-[#191719] underline decoration-[#9CA3AF] underline-offset-4 hover:bg-[#F7FBF8] sm:col-auto sm:py-3"
              >
                {showPreferences ? 'Hide preferences' : 'Manage preferences'}
              </button>
            </div>
          </div>

          {showPreferences && (
            <div className="mt-6 border-t border-[#E7E3E0] pt-5">
              <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[#191719]">Cookie settings</h3>
                  <p className="mt-1 text-sm text-[#777477]">Turn each optional category on or off. You can change your choice at any time.</p>
                </div>
                <span className="text-xs text-[#777477]">Your settings apply to this browser.</span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="flex items-start justify-between gap-4 rounded-xl border border-[#E7E3E0] bg-[#F7FBF7] p-4">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-[#191719]">Essential cookies</h4>
                    <p className="mt-1 text-sm leading-5 text-[#777477]">Keep the site working, protect your session and remember your security choices. These cannot be switched off.</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#E7E3E0] px-3 py-1 text-xs font-semibold text-[#191719]">Always on</span>
                </div>

                {([
                  ['preferences', 'Preference cookies', 'Remember choices such as your language and display settings.'],
                  ['analytics', 'Analytics cookies', 'Help us understand which pages are useful and where the site can be improved.'],
                  ['marketing', 'Marketing cookies', 'Allow campaign measurement and more relevant marketing.'],
                ] as const).map(([key, title, description]) => (
                  <label key={key} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-[#E7E3E0] bg-white p-4 transition hover:border-[#9CA3AF]">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#191719]">{title}</span>
                      <span className="mt-1 block text-sm leading-5 text-[#777477]">{description}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={choices[key]}
                      onChange={event => updateChoice(key, event.target.checked)}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#191719]"
                    />
                  </label>
                ))}
              </div>

              <div className="mt-5 flex flex-col-reverse gap-3 border-t border-[#E7E3E0] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-5 text-[#777477]">We save your selection and the time you made it. We do not use this form to collect your IP address.</p>
                <button
                  type="button"
                  onClick={() => savePreferences(choices)}
                  disabled={isSaving}
                  className="min-h-11 rounded-lg bg-[#191719] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#273449] disabled:opacity-60"
                >
                  {isSaving ? 'Saving…' : 'Save my choices'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
