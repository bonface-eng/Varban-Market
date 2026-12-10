"use client";

import { useState } from "react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { Card } from "@/components/ui/card";
import { ShieldCheck, Clock3, Copy } from "lucide-react";

export default function CryptoWithdrawForm() {
  const { user } = useUser();
  const [amount, setAmount] = useState("25");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [reference, setReference] = useState("");

  const submit = async () => {
    if (!user || busy) return;
    setBusy(true); setStatus("Submitting your withdrawal request…"); setReference("");
    try {
      const response = await authFetch(user, "/api/client/crypto-withdrawals", {
        method: "POST", body: JSON.stringify({ amountUsd: Number(amount), address: address.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit your crypto withdrawal.");
      setReference(result.reference || result.withdrawalId);
      setStatus(result.message || "Your request has entered the settlement queue.");
      setAmount("25"); setAddress("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not submit your crypto withdrawal.");
    } finally { setBusy(false); }
  };

  return (
    <Card className="bg-white border-[#E7E3E0] p-6 sm:p-8">
      <div className="max-w-xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E7E3E0] bg-white"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Tether%20USDT.png" alt="Tether USDT" className="h-8 w-8 rounded-full object-contain" /></div>
          <div><h3 className="text-sm font-semibold text-[#191719]">Withdraw USDT · TRC20</h3><p className="mt-1 text-xs leading-relaxed text-[#777477]">Request a crypto payout to your TRON wallet address. The request enters the settlement queue after submission.</p></div>
        </div>
        <div className="rounded-xl border border-[#E7E3E0] bg-[#F8F4EF] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#191719]"><Clock3 className="h-4 w-4 text-[#F36B0B]" /> Settlement target: within 15 minutes</div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#777477]">This is a processing target after request acceptance, not a guarantee of blockchain confirmation. Account verification, review and network conditions may affect completion.</p>
        </div>
        <label className="block text-xs font-semibold text-[#191719]">Amount (USD)
          <input type="number" min="10" max="5000" step="0.01" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-[#E7E3E0] bg-white px-3.5 text-sm text-[#191719] focus:border-[#F36B0B] focus:outline-none" />
        </label>
        <label className="block text-xs font-semibold text-[#191719]">USDT destination address · TRON network
          <input value={address} onChange={e => setAddress(e.target.value)} maxLength={40} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Enter TRON address beginning with T" className="mt-2 min-h-11 w-full rounded-lg border border-[#E7E3E0] bg-white px-3.5 text-xs font-mono text-[#191719] focus:border-[#F36B0B] focus:outline-none" />
        </label>
        <p className="text-[11px] leading-relaxed text-[#777477]">Only USDT on TRON (TRC20) is supported. Sending to an address on another network may result in permanent loss. Check the address carefully before submitting.</p>
        <button type="button" onClick={submit} disabled={busy || !address.trim()} className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#F36B0B] px-6 text-xs font-semibold text-white hover:bg-[#D95800] transition-colors disabled:opacity-50">{busy ? "Submitting…" : "Request crypto withdrawal"}</button>
        {status && <div role="status" aria-live="polite" className="rounded-xl border border-[#E7E3E0] bg-[#F8F4EF] p-4 text-xs leading-relaxed text-[#191719]">{reference && <div className="mb-2 flex items-center justify-between gap-2"><strong>Reference: {reference}</strong><button type="button" onClick={() => navigator.clipboard?.writeText(reference)} aria-label="Copy withdrawal reference"><Copy className="h-4 w-4 text-[#F36B0B]" /></button></div>}{status}</div>}
        <p className="flex items-center gap-2 text-[11px] text-[#777477]"><ShieldCheck className="h-4 w-4 text-[#F36B0B]" /> Funds are reserved on submission. Transfers are recorded only after settlement verification.</p>
      </div>
    </Card>
  );
}
