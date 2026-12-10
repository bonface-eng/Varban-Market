'use client';

import { useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { AlertTriangle, CheckCircle2, Clock3, Loader2, RefreshCw, Send, Smartphone, XCircle } from "lucide-react";

type TestResult = {
  id: string;
  status: string;
  amountKes: number;
  phoneLast4: string;
  environment: string;
  callbackReceived: boolean;
  providerResultCode: string | null;
  providerResultDescription: string | null;
  createdAt: number;
  walletCredit: false;
};

export default function MpesaLiveTestPage() {
  const { user } = useUser();
  const [phone, setPhone] = useState("0707590734");
  const [amount, setAmount] = useState("10");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [test, setTest] = useState<TestResult | null>(null);

  const startTest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !confirmed || busy) return;
    setBusy(true); setError(""); setMessage(""); setTest(null);
    try {
      const response = await authFetch(user, "/api/admin/mpesa-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: phone, amountKes: Number(amount), confirmLiveCharge: true }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not start the live test.");
      setMessage(result.message || "Safaricom accepted the test prompt.");
      setTest({
        id: result.testId, status: result.status, amountKes: result.amountKes,
        phoneLast4: result.phoneLast4, environment: result.environment,
        callbackReceived: false, providerResultCode: null, providerResultDescription: null,
        createdAt: Date.now(), walletCredit: false,
      });
      setConfirmed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the live test.");
    } finally { setBusy(false); }
  };

  const refreshStatus = async () => {
    if (!user || !test || checking) return;
    setChecking(true); setError("");
    try {
      const response = await authFetch(user, `/api/admin/mpesa-test?testId=${encodeURIComponent(test.id)}`, { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not query Safaricom.");
      setTest(result.test);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not query Safaricom.");
    } finally { setChecking(false); }
  };

  const final = test?.status === "PaidNoWalletCredit" || test?.status === "Cancelled" || test?.status === "TimedOut" || test?.status === "InitiationFailed";
  const StatusIcon = test?.status === "PaidNoWalletCredit" ? CheckCircle2 : test?.status === "Cancelled" || test?.status === "TimedOut" || test?.status === "InitiationFailed" ? XCircle : Clock3;

  return (
    <AuthedLayout title="M-Pesa Live Test" subtitle="Safaricom Daraja production diagnostics · no wallet settlement">
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="border border-[#E7E3E0] bg-white p-5 sm:p-7 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#F36B0B]/15 bg-[#F36B0B]/5">
              <Smartphone className="h-5 w-5 text-[#F36B0B]" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F36B0B]">Live provider test</p>
              <h2 className="mt-1 text-lg font-bold text-[#191719]">Send a real Daraja STK prompt</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#777477]">This sends a payment request to the phone number below using the configured M-Pesa environment. If the recipient enters their PIN, Safaricom may debit the selected amount. This diagnostic does not create a customer deposit or credit any wallet.</p>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="border border-[#E7E3E0] bg-[#FAFAF9] p-4"><span className="text-[9px] font-bold uppercase tracking-widest text-[#777477]">Environment</span><p className="mt-1 text-sm font-bold">Configured server environment</p><p className="mt-1 text-[10px] text-[#777477]">Secret values are never displayed.</p></div>
            <div className="border border-[#E7E3E0] bg-[#FAFAF9] p-4"><span className="text-[9px] font-bold uppercase tracking-widest text-[#777477]">Test amount</span><p className="mt-1 text-sm font-bold">KES 10–100</p><p className="mt-1 text-[10px] text-[#777477]">Hard-capped by the server.</p></div>
            <div className="border border-[#E7E3E0] bg-[#FAFAF9] p-4"><span className="text-[9px] font-bold uppercase tracking-widest text-[#777477]">Wallet effect</span><p className="mt-1 text-sm font-bold text-[#F36B0B]">No wallet credit</p><p className="mt-1 text-[10px] text-[#777477]">Test records are isolated from deposits.</p></div>
          </div>

          <form onSubmit={startTest} className="mt-7 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-widest text-[#777477]">Safaricom phone number</span><input value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" required className="h-11 w-full border border-[#E7E3E0] bg-white px-3 text-sm outline-none focus:border-[#F36B0B]" placeholder="07XXXXXXXX" /></label>
              <label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-widest text-[#777477]">Amount (KES)</span><input value={amount} onChange={e => setAmount(e.target.value)} type="number" min="10" max="100" step="1" required className="h-11 w-full border border-[#E7E3E0] bg-white px-3 text-sm font-mono outline-none focus:border-[#F36B0B]" /></label>
            </div>
            <label className="flex items-start gap-3 border border-[#E7C46A] bg-[#FFFBEB] p-4">
              <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#F36B0B]" />
              <span className="text-xs leading-5 text-[#7A5612]">I understand this is a live payment request. If the recipient authorizes it with their M-Pesa PIN, the selected amount may be debited. This is not a wallet deposit and no funds will be credited to a Varban account.</span>
            </label>
            {error && <div role="alert" className="border border-[#C43D3D]/30 bg-[#C43D3D]/5 p-3 text-xs text-[#B42318]">{error}</div>}
            <button type="submit" disabled={!confirmed || busy || !user} className="inline-flex h-11 items-center justify-center gap-2 bg-[#F36B0B] px-5 text-[10px] font-bold uppercase tracking-widest text-white hover:bg-[#191719] disabled:cursor-not-allowed disabled:opacity-40">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{busy ? "Sending request..." : "Send live STK prompt"}</button>
          </form>
        </section>

        {test && <section className="border border-[#E7E3E0] bg-white p-5 sm:p-7 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3"><StatusIcon className={test.status === "PaidNoWalletCredit" ? "h-5 w-5 text-[#F36B0B]" : "h-5 w-5 text-[#777477]"} /><div><h3 className="text-sm font-bold">Test request status: {test.status === "PaidNoWalletCredit" ? "Paid — no wallet credit" : test.status}</h3><p className="mt-1 text-xs text-[#777477]">Reference {test.id} · Phone ending {test.phoneLast4} · KES {test.amountKes}</p></div></div>
            <button type="button" onClick={refreshStatus} disabled={checking || final} className="inline-flex h-9 items-center gap-2 border border-[#E7E3E0] px-3 text-[10px] font-bold uppercase tracking-widest disabled:opacity-40">{checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}Check Safaricom</button>
          </div>
          {message && <p className="mt-4 border border-[#E7E3E0] bg-[#FAFAF9] p-3 text-xs text-[#191719]">{message}</p>}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="border border-[#E7E3E0] p-3"><span className="text-[9px] uppercase tracking-widest text-[#777477]">Callback</span><p className="mt-1 text-xs font-bold">{test.callbackReceived ? "Received" : "Awaiting callback"}</p></div>
            <div className="border border-[#E7E3E0] p-3"><span className="text-[9px] uppercase tracking-widest text-[#777477]">Daraja result code</span><p className="mt-1 text-xs font-mono font-bold">{test.providerResultCode || "Not returned"}</p></div>
            <div className="border border-[#E7E3E0] p-3"><span className="text-[9px] uppercase tracking-widest text-[#777477]">Wallet settlement</span><p className="mt-1 text-xs font-bold text-[#F36B0B]">Disabled</p></div>
          </div>
          {test.providerResultDescription && <p className="mt-4 text-xs leading-5 text-[#777477]">{test.providerResultDescription}</p>}
          <p className="mt-4 text-[10px] text-[#777477]">A callback is recorded separately from the authoritative Daraja status query. A successful test is never posted to the customer wallet or platform deposit ledger.</p>
        </section>}
      </div>
    </AuthedLayout>
  );
}
