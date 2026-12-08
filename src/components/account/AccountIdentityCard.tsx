'use client';

import { useEffect, useState } from "react";
import { Copy, CreditCard, Check, Loader2, Share2 } from "lucide-react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";

type Identity = { accountNumber: string; referralCode: string; referralUrl: string };

export default function AccountIdentityCard() {
  const { user } = useUser();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    let active = true;
    if (!user) return;
    authFetch(user, "/api/account/identity", { method: "POST" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load account details.");
        if (active) setIdentity(data);
      })
      .catch(err => { if (active) setError(err.message || "Could not load account details."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(""), 1800);
    } catch { setError("Copy is unavailable in this browser. Select and copy the value instead."); }
  };

  return (
    <section aria-label="Varban Markets account card" className="relative overflow-hidden rounded-[22px] border border-[#26364F] bg-[#101D32] p-5 text-white shadow-[0_18px_45px_rgba(16,29,50,0.16)] sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border border-white/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-7 h-40 w-40 rounded-full border border-white/10" />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/90">Varban Markets</p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-white/45">Client account card</p>
        </div>
        <CreditCard className="h-7 w-7 text-white/70" strokeWidth={1.4} />
      </div>
      <div className="relative mt-8">
        <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/55">Account number</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="font-mono text-xl font-semibold tracking-[0.12em] sm:text-2xl">{loading ? "•••• ••••••••" : identity?.accountNumber || "Not available"}</p>
          {identity?.accountNumber && <button type="button" onClick={() => copy(identity.accountNumber, "account")} aria-label="Copy account number" className="rounded-lg border border-white/15 p-2 text-white/70 hover:bg-white/10">{copied === "account" ? <Check className="h-4 w-4"/> : <Copy className="h-4 w-4"/>}</button>}
        </div>
      </div>
      <div className="relative mt-7 grid gap-4 border-t border-white/15 pt-4 sm:grid-cols-[0.7fr_1.3fr]">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/55">Referral code</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="font-mono text-sm font-bold tracking-[0.18em]">{loading ? "••••••••" : identity?.referralCode || "—"}</span>
            {identity?.referralCode && <button type="button" onClick={() => copy(identity.referralCode, "code")} aria-label="Copy referral code" className="rounded-md p-1.5 text-white/65 hover:bg-white/10">{copied === "code" ? <Check className="h-3.5 w-3.5"/> : <Copy className="h-3.5 w-3.5"/>}</button>}
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/55">Personal referral link</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-xs text-white/85">{identity?.referralUrl || (loading ? "Generating secure account details…" : "—")}</span>
            {identity?.referralUrl && <button type="button" onClick={() => copy(identity.referralUrl, "url")} aria-label="Copy referral link" className="rounded-md border border-white/15 p-2 text-white/70 hover:bg-white/10">{copied === "url" ? <Check className="h-4 w-4"/> : <Share2 className="h-4 w-4"/>}</button>}
          </div>
        </div>
      </div>
      {error && <p role="alert" className="relative mt-3 text-[10px] text-[#FECACA]">{error}</p>}
      {loading && <Loader2 className="absolute bottom-5 right-5 h-4 w-4 animate-spin text-white/60"/>}
    </section>
  );
}
