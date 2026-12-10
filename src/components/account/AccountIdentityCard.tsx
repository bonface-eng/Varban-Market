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
    <section aria-label="Skydale Global Market account card" className="relative overflow-hidden rounded-xl border border-[#E7E3E0] bg-white p-5 text-[#191719] sm:p-6">
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#D95800]">Skydale Global Market</p>
          <p className="mt-0.5 text-xs text-[#777477]">Client account summary</p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F8F4EF] text-[#F36B0B]">
          <CreditCard className="h-5 w-5" />
        </span>
      </div>
      <div className="relative mt-5">
        <p className="text-xs font-medium text-[#777477]">Account number</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
          <p className="font-mono text-xl font-bold tracking-tight text-[#191719] sm:text-2xl">{loading ? "•••• ••••••••" : identity?.accountNumber || "Not available"}</p>
          {identity?.accountNumber && <button type="button" onClick={() => copy(identity.accountNumber, "account")} aria-label="Copy account number" className="rounded-lg border border-[#E7E3E0] bg-[#F7FBF8] p-2 text-[#64748B] transition hover:border-[#B9E2BD] hover:bg-[#F8F4EF] hover:text-[#D95800]">{copied === "account" ? <Check className="h-4 w-4 text-[#F36B0B]"/> : <Copy className="h-4 w-4"/>}</button>}
        </div>
      </div>
      <div className="relative mt-5 grid gap-4 border-t border-[#E7EFE8] pt-4 sm:grid-cols-[0.7fr_1.3fr]">
        <div>
          <p className="text-[11px] font-medium text-[#777477]">Referral code</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-sm font-semibold text-[#191719]">{loading ? "••••••••" : identity?.referralCode || "—"}</span>
            {identity?.referralCode && <button type="button" onClick={() => copy(identity.referralCode, "code")} aria-label="Copy referral code" className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F8F4EF] hover:text-[#D95800]">{copied === "code" ? <Check className="h-3.5 w-3.5 text-[#F36B0B]"/> : <Copy className="h-3.5 w-3.5"/>}</button>}
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#777477]">Personal referral link</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-xs text-[#191719]">{identity?.referralUrl || (loading ? "Generating secure account details…" : "—")}</span>
            {identity?.referralUrl && <button type="button" onClick={() => copy(identity.referralUrl, "url")} aria-label="Copy referral link" className="rounded-lg border border-[#E7E3E0] bg-[#F7FBF8] p-2 text-[#64748B] hover:border-[#B9E2BD] hover:bg-[#F8F4EF] hover:text-[#D95800]">{copied === "url" ? <Check className="h-4 w-4 text-[#F36B0B]"/> : <Share2 className="h-4 w-4"/>}</button>}
          </div>
        </div>
      </div>
      {error && <p role="alert" className="relative mt-3 text-xs text-[#DC2626]">{error}</p>}
      {loading && <Loader2 className="absolute bottom-5 right-5 h-4 w-4 animate-spin text-[#F36B0B]"/>}
    </section>
  );
}
