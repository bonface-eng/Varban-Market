"use client";

import { useState, type FormEvent } from "react";
import { Card } from "@/components/ui/card";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { Check, Copy, ExternalLink, ShieldCheck } from "lucide-react";

const DEPOSIT_ADDRESS = "TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt";

export default function CryptoDepositForm() {
  const { user } = useUser();
  const [amount, setAmount] = useState("");
  const [txHash, setTxHash] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(DEPOSIT_ADDRESS);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setMessage({ type: "error", text: "Copy failed. Select and copy the wallet address manually." });
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await authFetch(user, "/api/payments/crypto/trc20/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountUsdt: amount, txHash }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit the deposit for review.");
      setMessage({ type: "success", text: "Transaction submitted. Your USD wallet will be credited only after an administrator verifies the transfer on TronScan." });
      setAmount("");
      setTxHash("");
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Deposit submission failed." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="overflow-hidden border-[#E7E3E0] bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Tether%20USDT.png" alt="Tether USDT" className="h-10 w-10 rounded-full" />
          <div><h3 className="text-base font-bold text-[#191719]">Deposit USDT</h3><p className="mt-0.5 text-xs text-[#777477]">Tether USD · TRC20 network</p></div>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-[#E7E3E0] px-3 py-1.5">
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Tron.network%20logo.svg" alt="TRON" className="h-5 w-auto max-w-[62px] object-contain" />
          <span className="text-[10px] font-bold tracking-wide text-[#191719]">TRON · TRC20</span>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-[#E7E3E0] bg-[#F7FBF7] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase tracking-widest text-[#777477]">Deposit wallet address</span><span className="rounded-full bg-[#EAF7EB] px-2 py-1 text-[9px] font-bold text-[#F36B0B]">USDT only · TRC20</span></div>
        <div className="mt-3 break-all font-mono text-sm font-semibold leading-relaxed text-[#191719]">{DEPOSIT_ADDRESS}</div>
        <button type="button" onClick={copyAddress} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E7E3E0] bg-white px-3 py-2 text-xs font-semibold text-[#191719]">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? "Copied" : "Copy wallet address"}
        </button>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#FEC84B] bg-[#FFFAEB] p-3 text-xs leading-relaxed text-[#93370D]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>Send <strong>USDT on the TRON (TRC20) network only</strong>. Do not send USDT on ERC20, BEP20, or any other network, and do not send TRX. Transfers on the wrong network may be permanently lost. Allow the blockchain transfer to complete before submitting its transaction ID.</p>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="usdt-amount" className="mb-1.5 block text-xs font-semibold text-[#191719]">Amount sent (USDT)</label>
          <input id="usdt-amount" inputMode="decimal" type="number" min="0.01" max="1000000" step="0.000001" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="e.g. 100.00" className="w-full rounded-lg border border-[#E7E3E0] px-3 py-3 text-sm outline-none focus:border-[#777477]" />
          <p className="mt-1 text-[10px] text-[#777477]">USDT is treated at a 1:1 USD reference rate. Final credited value is based on the amount independently verified by an administrator.</p>
          {amount && Number(amount) > 0 && Number.isFinite(Number(amount)) && <p className="mt-2 text-xs font-semibold text-[#F36B0B]">Estimated wallet credit: ${Number(amount).toFixed(2)} USD, after admin verification</p>}
        </div>
        <div>
          <label htmlFor="trc20-txid" className="mb-1.5 block text-xs font-semibold text-[#191719]">TRON transaction ID (TxID)</label>
          <input id="trc20-txid" type="text" required minLength={64} maxLength={64} pattern="[A-Fa-f0-9]{64}" value={txHash} onChange={e => setTxHash(e.target.value.trim())} placeholder="Paste the 64-character transaction ID" className="w-full rounded-lg border border-[#E7E3E0] px-3 py-3 font-mono text-xs outline-none focus:border-[#777477]" />
        </div>
        <button type="submit" disabled={busy || !user} className="w-full rounded-lg bg-[#191719] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#191719] disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Submitting for verification..." : "Submit transaction for verification"}</button>
      </form>

      {message && <p role="status" className={`mt-4 rounded-lg border p-3 text-xs leading-relaxed ${message.type === "success" ? "border-[#ABEFC6] bg-[#EAF7EB] text-[#067647]" : "border-[#FDA29B] bg-[#FEF3F2] text-[#B42318]"}`}>{message.text}</p>}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7EFE8] pt-4">
        <p className="text-[10px] text-[#777477]">Review status: Pending until confirmed by Varban administrators.</p>
        <a href="https://tronscan.org/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#191719] hover:underline">Open TronScan <ExternalLink className="h-3 w-3" /></a>
      </div>
      <p className="mt-2 text-[9px] leading-relaxed text-[#777477]">Logo credits: <a className="underline" href="https://commons.wikimedia.org/wiki/File:Tether_USDT.png" target="_blank" rel="noopener noreferrer">Tether USDT by Spuspita (CC BY-SA 4.0)</a> · <a className="underline" href="https://commons.wikimedia.org/wiki/File:Tron.network_logo.svg" target="_blank" rel="noopener noreferrer">TRON logo (public domain)</a>.</p>
    </Card>
  );
}
