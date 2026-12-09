'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Cookie, ExternalLink, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useUser, useFirestore, useDoc } from '@/firebase';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientPageText } from '@/app/lib/client-page-translations';

export default function PrivacyPreferencesTab() {
  const { locale } = useTranslation();
  const tx = (text: string) => clientPageText(locale, text);
  const { user } = useUser();
  const db = useFirestore();
  const { data: profile, loading } = useDoc<any>(db, user ? `users/${user.uid}` : null);
  const [notice, setNotice] = useState('');
  const consent = profile?.compliance?.cookieConsent || tx("No account record");
  const consentAt = profile?.compliance?.cookieConsentAt?.toDate?.();
  const choices = profile?.compliance?.cookiePreferences;

  const reopenCookieSettings = () => {
    try { localStorage.removeItem('varban_cookie_preferences_v2'); } catch {}
    window.dispatchEvent(new Event('varban:cookie-preferences-open'));
    setNotice(tx("Cookie settings have been opened. Save your updated choices in the panel."));
  };

  return <div className="mx-auto max-w-3xl space-y-5">
    <Card className="space-y-5 border-[#DDE8DF] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-start gap-3 border-b border-[#F0F0F0] pb-5"><ShieldCheck className="mt-0.5 h-5 w-5 text-[#263445]" /><div><h3 className="text-sm font-semibold text-[#172B45]">{tx("Privacy and data choices")}</h3><p className="mt-1 text-sm leading-6 text-[#788596]">{tx("Review the optional cookie categories you have allowed and change your choice whenever you like.")}</p></div></div>
      <div className="rounded-xl border border-[#DDE8DF] bg-[#F7FBF7] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium text-[#263445]">{tx("Cookie consent")}</span><span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#263445]">{loading ? tx("Loading…") : consent}</span></div>
        <p className="mt-2 text-xs text-[#788596]">{consentAt ? `Last saved ${consentAt.toLocaleString()}` : tx("No saved consent timestamp is available in your account record.")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          [tx("Essential"),tx("Always enabled"),tx("Required for sign-in, security and core site functions.")],
          [tx("Preferences"),choices?.preferences ? tx("Allowed") : tx("Not allowed"),tx("Remember settings such as language and display choices.")],
          [tx("Analytics"),choices?.analytics ? tx("Allowed") : tx("Not allowed"),tx("Help us understand how the platform is used.")],
          [tx("Marketing"),choices?.marketing ? tx("Allowed") : tx("Not allowed"),tx("Measure campaigns and improve relevant communications.")]
        ].map(([name,status,description])=><div key={name} className="rounded-xl border border-[#DDE8DF] p-4"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-[#172B45]">{name}</p><span className="text-xs text-[#788596]">{status}</span></div><p className="mt-1 text-xs leading-5 text-[#788596]">{description}</p></div>)}
      </div>
      <button type="button" onClick={reopenCookieSettings} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#172B45] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#273449]"><Cookie className="h-4 w-4" /> Review cookie choices</button>
      {notice && <p role="status" className="text-sm text-[#35B83A]">{notice}</p>}
      <div className="border-t border-[#F0F0F0] pt-5"><Link href="/terms/privacy" className="inline-flex items-center gap-2 text-sm font-medium text-[#263445] underline underline-offset-4">Read the privacy policy <ExternalLink className="h-3.5 w-3.5" /></Link><p className="mt-2 text-xs leading-5 text-[#788596]">{tx("Cookie choices are not the same as a request to access, correct or erase personal information. Use the support team for formal data-rights requests.")}</p></div>
    </Card>
  </div>;
}
