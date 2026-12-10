'use client';

import * as React from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { ArrowDownLeft, ArrowUpRight, Clock3, RefreshCw, Search, Send, ShieldAlert, Wallet, Loader2, CheckCircle2 } from "lucide-react";
import Link from "next/link";

type FinanceRow = {
  id: string; userId: string; userName: string; email: string; type: string; method: string;
  provider: string; asset: string; amountUsd: number; amountKes: number; status: string;
  timestamp: number; reference: string; receiptNumber: string; phoneLast4: string;
  checkoutRequestId: string; merchantRequestId: string; promptSentAt: number; promptAttemptedAt: number; providerState: string; isPending: boolean; isDisputed: boolean;
};
type FinanceData = {
  generatedAt: number; transactionCount: number;
  totals: { depositsUsd: number; withdrawalsUsd: number; pendingCount: number; disputeCount: number; successfulDepositCount: number; successfulWithdrawalCount: number };
  channels: { channel: string; count: number; amountUsd: number; amountKes: number }[];
  latestDeposit: FinanceRow | null; latestWithdrawal: FinanceRow | null;
  latest: FinanceRow[]; pending: FinanceRow[]; mpesaBacklog: FinanceRow[];
  disputes: { id: string; userId: string; userName: string; type: string; amountUsd: number; status: string; timestamp: number; reference: string; reason: string }[];
};
type Client = { id: string; full_name: string; email: string; real_balance: number; phone_number?: string; role?: string };

const money = (amount: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(amount) || 0);
const kes = (amount: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(Number(amount) || 0);
const date = (value: number) => value ? new Date(value).toLocaleString() : "—";

export default function AdminFinancePage() {
  const { user } = useUser();
  const [data, setData] = React.useState<FinanceData | null>(null);
  const [clients, setClients] = React.useState<Client[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState("");
  const [tab, setTab] = React.useState("Overview");
  const [search, setSearch] = React.useState("");
  const [userId, setUserId] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [amountKes, setAmountKes] = React.useState("");
  const [confirmCharge, setConfirmCharge] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [prompt, setPrompt] = React.useState<{ userId: string; paymentId: string; message: string; status: string; amountKes: number; amountUsd: number } | null>(null);
  const [promptError, setPromptError] = React.useState("");
  const [checkingPrompt, setCheckingPrompt] = React.useState(false);
  const [confirmBacklogRelease, setConfirmBacklogRelease] = React.useState(false);
  const [releasingBacklog, setReleasingBacklog] = React.useState(false);
  const [backlogMessage, setBacklogMessage] = React.useState("");
  const [backlogError, setBacklogError] = React.useState("");

  const load = React.useCallback(async (quiet = false) => {
    if (!user) return;
    quiet ? setRefreshing(true) : setLoading(true);
    setError("");
    try {
      // The finance overview must remain usable even if the optional customer directory
      // endpoint is temporarily unavailable. Only the STK-prompt form depends on it.
      const [financeResponse, clientsResponse] = await Promise.all([
        authFetch(user, "/api/admin/finance", { cache: "no-store" }),
        authFetch(user, "/api/admin/clients", { cache: "no-store" }).catch(() => null),
      ]);
      const finance = await financeResponse.json().catch(() => ({}));
      if (!financeResponse.ok) throw new Error(finance.error || "Finance data unavailable.");
      setData(finance);
      if (clientsResponse?.ok) {
        const clientResult = await clientsResponse.json().catch(() => ({}));
        setClients(Array.isArray(clientResult.clients) ? clientResult.clients : []);
      } else {
        setClients([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Finance data unavailable.");
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, [user]);

  React.useEffect(() => { if (user) void load(); }, [user, load]);

  React.useEffect(() => {
    if (!userId) return;
    const selected = clients.find(client => client.id === userId);
    setPhone(selected?.phone_number || "");
  }, [userId, clients]);

  const selectedClient = clients.find(client => client.id === userId);
  const sendPrompt = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !selectedClient || !confirmCharge || sending) return;
    setSending(true); setPromptError(""); setPrompt(null);
    try {
      const response = await authFetch(user, "/api/admin/mpesa-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ userId, phoneNumber: phone, amountKes: Number(amountKes), confirmLiveCharge: true }),
      });
      const result = await response.json();
      if (!response.ok && !result.paymentId) throw new Error(result.error || "The STK prompt could not be sent.");
      setPrompt({ userId, paymentId: result.paymentId, message: result.message || result.error || "Prompt submitted for reconciliation.", status: result.status || "Pending", amountKes: Number(result.amountKes || amountKes), amountUsd: Number(result.amountUsd || 0) });
      setConfirmCharge(false);
      setAmountKes("");
      await load(true);
    } catch (err) {
      setPromptError(err instanceof Error ? err.message : "The STK prompt could not be sent.");
    } finally { setSending(false); }
  };

  const checkPrompt = async () => {
    if (!user || !prompt || checkingPrompt) return;
    setCheckingPrompt(true); setPromptError("");
    try {
      const response = await authFetch(user, `/api/admin/mpesa-prompt?userId=${encodeURIComponent(prompt.userId)}&paymentId=${encodeURIComponent(prompt.paymentId)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not reconcile with Safaricom.");
      setPrompt(current => current ? { ...current, status: result.status, amountKes: result.amountKes, amountUsd: result.amountUsd, message: result.credited ? `Safaricom confirmed payment. Receipt ${result.receiptNumber || "recorded"}; wallet credited.` : `Current payment status: ${result.status}. Wallet credit is still awaiting authoritative confirmation.` } : current);
      await load(true);
    } catch (err) {
      setPromptError(err instanceof Error ? err.message : "Could not reconcile with Safaricom.");
    } finally { setCheckingPrompt(false); }
  };

  const releaseMpesaBacklog = async () => {
    if (!user || !confirmBacklogRelease || releasingBacklog) return;
    setReleasingBacklog(true);
    setBacklogError("");
    setBacklogMessage("");
    try {
      const response = await authFetch(user, "/api/admin/mpesa-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "release-unprompted-backlog", confirmNoPromptDelivered: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The M-Pesa backlog could not be cleared.");
      setBacklogMessage(result.message || `Released ${Number(result.released || 0)} record(s).`);
      setConfirmBacklogRelease(false);
      await load(true);
    } catch (err) {
      setBacklogError(err instanceof Error ? err.message : "The M-Pesa backlog could not be cleared.");
    } finally {
      setReleasingBacklog(false);
    }
  };

  const rows = data?.latest || [];
  const filtered = rows.filter(row => [row.userName, row.email, row.reference, row.type, row.method, row.status].join(" ").toLowerCase().includes(search.toLowerCase()));
  const tabRows = tab === "Deposits" ? filtered.filter(row => row.type.toLowerCase().includes("deposit"))
    : tab === "Withdrawals" ? filtered.filter(row => row.type.toLowerCase().includes("withdrawal"))
    : tab === "Pending" ? filtered.filter(row => row.isPending)
    : filtered;
  const tabs = ["Overview", "Transactions", "Deposits", "Withdrawals", "Pending", "Disputes"];

  return (
    <AuthedLayout title="Finance" subtitle="Unified deposits, withdrawals, settlement activity and payment operations">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm font-semibold text-[#191719]">Financial operations</p><p className="mt-0.5 text-xs text-[#777477]">Live ledger data · {data?.transactionCount ?? 0} transactions indexed</p></div>
          <button onClick={() => void load(true)} disabled={refreshing} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E7E3E0] bg-white px-4 text-xs font-semibold text-[#191719] hover:bg-[#F7FBF8] disabled:opacity-50">{refreshing ? <Loader2 className="h-4 w-4 animate-spin text-[#F36B0B]" /> : <RefreshCw className="h-4 w-4 text-[#F36B0B]" />}Refresh finance data</button>
        </div>
        {error && <div role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-3 text-sm text-[#DC2626]">{error}</div>}
        {loading && !data ? <div className="rounded-xl border border-[#E7E3E0] bg-white p-16 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-[#F36B0B]" /><p className="mt-3 text-xs text-[#777477]">Loading financial ledger…</p></div> : data && <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Confirmed deposits" value={money(data.totals.depositsUsd)} note={`${data.totals.successfulDepositCount} settled deposits`} icon={<ArrowDownLeft className="h-4 w-4 text-[#F36B0B]" />} />
            <Metric label="Completed withdrawals" value={money(data.totals.withdrawalsUsd)} note={`${data.totals.successfulWithdrawalCount} settled withdrawals`} icon={<ArrowUpRight className="h-4 w-4 text-[#777477]" />} />
            <Metric label="Pending transactions" value={String(data.totals.pendingCount)} note="Awaiting review or provider settlement" icon={<Clock3 className="h-4 w-4 text-[#F59E0B]" />} />
            <Metric label="Open disputes" value={String(data.totals.disputeCount)} note="Flagged transaction and dispute records" icon={<ShieldAlert className="h-4 w-4 text-[#DC2626]" />} />
          </div>

          <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-xl border border-[#E7E3E0] bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E7E3E0] px-5 py-4"><div><h2 className="text-sm font-semibold text-[#191719]">Deposits by channel</h2><p className="mt-0.5 text-xs text-[#777477]">Confirmed deposits, grouped by recorded payment method</p></div><Wallet className="h-4 w-4 text-[#F36B0B]" /></div>
              <div className="divide-y divide-[#E7EFE8]">
                {data.channels.length ? data.channels.map(channel => <div key={channel.channel} className="flex items-center justify-between gap-4 px-5 py-3"><div><p className="text-sm font-semibold text-[#191719]">{channel.channel}</p><p className="text-xs text-[#777477]">{channel.count} deposits · {kes(channel.amountKes)}</p></div><p className="font-mono text-sm font-bold text-[#191719]">{money(channel.amountUsd)}</p></div>) : <p className="px-5 py-8 text-center text-xs text-[#777477]">No confirmed deposits recorded yet.</p>}
              </div>
            </div>
            <div className="rounded-xl border border-[#E7E3E0] bg-white overflow-hidden">
              <div className="border-b border-[#E7E3E0] px-5 py-4"><h2 className="text-sm font-semibold text-[#191719]">Latest settlements</h2><p className="mt-0.5 text-xs text-[#777477]">Most recent confirmed deposit and withdrawal</p></div>
              <div className="space-y-4 p-5">
                <Settlement label="Latest deposit" row={data.latestDeposit} />
                <div className="border-t border-[#E7EFE8]" />
                <Settlement label="Latest withdrawal" row={data.latestWithdrawal} />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-[#E7E3E0] bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E3E0] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-[#191719]">M-Pesa pending backlog</h2>
                <p className="mt-0.5 text-xs text-[#777477]">Legacy pending deposits with no Safaricom request IDs and no recorded prompt-sent time</p>
              </div>
              <span className="rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-3 py-1 text-xs font-semibold text-[#B45309]">{data?.mpesaBacklog?.length || 0} eligible</span>
            </div>
            <div className="space-y-4 p-5">
              {(data?.mpesaBacklog || []).length ? (
                <div className="rounded-lg divide-y divide-[#E7EFE8] border border-[#E7EFE8]">
                  {(data?.mpesaBacklog || []).slice(0, 6).map(row => (
                    <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#191719]">{row.userName || row.email || row.userId}</p>
                        <p className="mt-1 truncate font-mono text-[11px] text-[#777477]">{row.reference} · {row.status}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold text-[#191719]">{kes(row.amountKes)}</p>
                        <p className="mt-1 text-[11px] text-[#777477]">{date(row.timestamp)}</p>
                      </div>
                    </div>
                  ))}
                  {(data?.mpesaBacklog || []).length > 6 && <p className="px-4 py-2 text-[11px] text-[#777477]">Showing 6 of {data?.mpesaBacklog.length} eligible records.</p>}
                </div>
              ) : <p className="rounded-lg border border-dashed border-[#E7E3E0] px-4 py-6 text-center text-xs text-[#777477]">No unprompted pending M-Pesa records are currently eligible for release.</p>}
              <p className="text-xs leading-5 text-[#777477]">Records with a CheckoutRequestID, MerchantRequestID, or recorded prompt-sent time are never cleared by this action. They remain protected and must be reconciled with Safaricom.</p>
              <label className="flex items-start gap-2 text-xs leading-5 text-[#191719]">
                <input type="checkbox" checked={confirmBacklogRelease} onChange={event => setConfirmBacklogRelease(event.target.checked)} className="mt-1 accent-[#F36B0B]" />
                I have verified that no STK prompt was delivered for the eligible records. I understand this releases the customer&apos;s pending-payment lock so they can start a new payment.
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void releaseMpesaBacklog()} disabled={!confirmBacklogRelease || !(data?.mpesaBacklog?.length) || releasingBacklog} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#191719] hover:bg-[#191719] px-4 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40">
                  {releasingBacklog ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {releasingBacklog ? "Clearing backlog…" : "Clear all eligible backlog"}
                </button>
                {backlogMessage && <p role="status" className="text-xs font-semibold text-[#D95800]">{backlogMessage}</p>}
                {backlogError && <p role="alert" className="text-xs text-[#DC2626]">{backlogError}</p>}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-[#E7E3E0] bg-white overflow-hidden">
            <div className="border-b border-[#E7E3E0] px-5 py-4"><div className="flex items-center gap-2"><Send className="h-4 w-4 text-[#F36B0B]" /><h2 className="text-sm font-semibold text-[#191719]">Prompt a customer via M-Pesa</h2></div><p className="mt-0.5 text-xs text-[#777477]">Send a live Safaricom STK request for a customer wallet deposit. The customer must authorize the charge on their phone.</p></div>
            <form onSubmit={sendPrompt} className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
              <label className="block text-xs font-semibold text-[#191719]">Customer account<select value={userId} onChange={event => setUserId(event.target.value)} required className="mt-2 h-10 w-full rounded-lg border border-[#E7E3E0] bg-white px-3 text-sm focus:border-[#F36B0B] focus:outline-none"><option value="">Select customer…</option>{clients.filter(client => client.role !== "Admin").map(client => <option key={client.id} value={client.id}>{client.full_name || client.email || client.id.slice(0, 10)} · {client.email}</option>)}</select></label>
              <label className="block text-xs font-semibold text-[#191719]">Customer saved M-Pesa number<input value={phone} readOnly required inputMode="tel" placeholder="Add a phone number in the customer profile" className="mt-2 h-10 w-full rounded-lg cursor-not-allowed border border-[#E7E3E0] bg-[#F7FBF8] px-3 text-sm" /><span className="mt-1 block text-[11px] font-normal text-[#777477]">The STK prompt is sent to the number saved in the selected customer profile.</span></label>
              <label className="block text-xs font-semibold text-[#191719]">Amount (KES)<input value={amountKes} onChange={event => setAmountKes(event.target.value)} type="number" min="1" step="1" required placeholder="e.g. 1000" className="mt-2 h-10 w-full rounded-lg border border-[#E7E3E0] px-3 font-mono text-sm focus:border-[#F36B0B] focus:outline-none" /></label>
              <div className="flex items-end"><button type="submit" disabled={!userId || !phone || !amountKes || !confirmCharge || sending} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#F36B0B] hover:bg-[#D95800] px-4 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40">{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{sending ? "Sending…" : "Send STK prompt"}</button></div>
              <label className="flex items-start gap-2 text-xs leading-5 text-[#191719] md:col-span-2 xl:col-span-4"><input type="checkbox" checked={confirmCharge} onChange={event => setConfirmCharge(event.target.checked)} className="mt-1 accent-[#F36B0B]" />I confirm this is a real customer payment request. If the customer enters their M-Pesa PIN, Safaricom may debit the entered amount. Wallet credit occurs only after server-side STK Query confirmation.</label>
              {promptError && <p role="alert" className="text-xs text-[#DC2626] md:col-span-2 xl:col-span-4">{promptError}</p>}
              {prompt && <div className="rounded-xl border border-[#E7E3E0] bg-[#F7FBF8] p-4 md:col-span-2 xl:col-span-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-[#191719]">M-Pesa request · {prompt.status}</p><p className="mt-1 text-xs text-[#777477]">KES {prompt.amountKes.toLocaleString("en-KE")} · {money(prompt.amountUsd)} · Ref {prompt.paymentId}</p><p className="mt-2 text-xs text-[#191719]">{prompt.message}</p></div><button type="button" onClick={checkPrompt} disabled={checkingPrompt || prompt.status === "Confirmed" || prompt.status === "Failed"} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E7E3E0] bg-white px-4 text-xs font-semibold hover:bg-[#F7FBF8] disabled:opacity-40">{checkingPrompt ? <Loader2 className="h-4 w-4 animate-spin text-[#F36B0B]" /> : <RefreshCw className="h-4 w-4 text-[#F36B0B]" />}Check Safaricom status</button></div>{prompt.status === "Confirmed" && <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#D95800]"><CheckCircle2 className="h-4 w-4" />Payment confirmed and customer wallet credited.</p>}</div>}
            </form>
          </section>

          <div className="flex flex-wrap gap-2 border-b border-[#E7E3E0]">{tabs.map(item => <button key={item} onClick={() => setTab(item)} className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${tab === item ? "border-[#F36B0B] text-[#D95800]" : "border-transparent text-[#777477] hover:text-[#191719]"}`}>{item}</button>)}</div>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-[#191719]">{tab === "Overview" ? "Live transaction activity" : tab}</h2><p className="mt-0.5 text-xs text-[#777477]">Latest 250 transaction records · refresh to reconcile the current ledger</p></div><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777477]" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search user, reference, channel…" className="h-10 w-full rounded-lg border border-[#E7E3E0] bg-white pl-9 pr-3 text-xs focus:border-[#F36B0B] focus:outline-none sm:w-72" /></div></div>
          {tab === "Disputes" ? <div className="overflow-x-auto rounded-xl border border-[#E7E3E0] bg-white"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-[#F7FBF8] text-xs font-semibold text-[#777477]"><tr><th className="p-4">Reference</th><th className="p-4">Customer</th><th className="p-4">Issue</th><th className="p-4">Amount</th><th className="p-4">Status</th><th className="p-4">Opened</th></tr></thead><tbody className="divide-y divide-[#E7EFE8]">{data.disputes.filter(item => [item.userName, item.reference, item.reason, item.status].join(" ").toLowerCase().includes(search.toLowerCase())).map(item => <tr key={item.id}><td className="p-4 font-mono">{item.reference}</td><td className="p-4">{item.userName || item.userId}</td><td className="p-4">{item.reason || item.type}</td><td className="p-4 font-mono">{money(item.amountUsd)}</td><td className="p-4">{item.status}</td><td className="p-4">{date(item.timestamp)}</td></tr>)}{!data.disputes.length && <tr><td colSpan={6} className="p-12 text-center text-[#777477]">No dispute records found.</td></tr>}</tbody></table></div> : <div className="overflow-x-auto rounded-xl border border-[#E7E3E0] bg-white"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-[#F7FBF8] text-xs font-semibold text-[#777477]"><tr><th className="p-4">Customer</th><th className="p-4">Transaction</th><th className="p-4">Channel</th><th className="p-4">Amount</th><th className="p-4">Status</th><th className="p-4">Reference / Time</th></tr></thead><tbody className="divide-y divide-[#E7EFE8]">{tabRows.map(row => <tr key={row.userId + row.id} className="hover:bg-[#F7FBF8]"><td className="p-4"><p className="font-semibold text-[#191719]">{row.userName || row.userId.slice(0, 12)}</p><p className="mt-1 text-[11px] text-[#777477]">{row.email}</p></td><td className="p-4"><p className="font-semibold">{row.type}</p><p className="mt-1 text-[11px] text-[#777477]">{row.asset || row.provider}</p></td><td className="p-4">{row.method}</td><td className="p-4 font-mono font-semibold">{money(row.amountUsd)}{row.amountKes > 0 && <p className="mt-1 text-[11px] text-[#777477]">{kes(row.amountKes)}</p>}</td><td className="p-4"><span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${row.isDisputed ? "border-[#F3D1D4] bg-[#FDF2F3] text-[#DC2626]" : row.isPending ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]" : "border-[#E7E3E0] text-[#191719]"}`}>{row.status}</span></td><td className="p-4"><p className="font-mono">{row.reference}</p><p className="mt-1 text-[11px] text-[#777477]">{date(row.timestamp)}</p></td></tr>)}{!tabRows.length && <tr><td colSpan={6} className="p-12 text-center text-[#777477]">No matching transactions.</td></tr>}</tbody></table></div>}
          <div className="flex flex-wrap gap-4 text-xs"><Link href="/admin/deposits" className="font-semibold text-[#D95800] hover:underline">Open deposit verification queue</Link><Link href="/admin/withdrawals" className="font-semibold text-[#D95800] hover:underline">Open withdrawal approval and payout queue</Link><Link href="/admin/transactions" className="font-semibold text-[#D95800] hover:underline">Open full platform ledger</Link><Link href="/admin/mpesa-test" className="font-semibold text-[#D95800] hover:underline">Open M-Pesa diagnostics</Link></div>
          <p className="text-xs text-[#777477]">Last refreshed {date(data.generatedAt)}. Totals are calculated from the full Firestore transaction collection; activity tables show the latest 250 records.</p>
        </>}
      </div>
    </AuthedLayout>
  );
}

function Metric({ label, value, note, icon }: { label: string; value: string; note: string; icon: React.ReactNode }) {
  return <div className="rounded-xl border border-[#E7E3E0] bg-white p-5"><div className="flex items-center justify-between text-[#777477]"><span className="text-xs font-medium">{label}</span>{icon}</div><p className="mt-3 text-2xl font-bold tracking-tight text-[#191719]">{value}</p><p className="mt-1 text-xs text-[#777477]">{note}</p></div>;
}
function Settlement({ label, row }: { label: string; row: FinanceRow | null }) {
  return <div><p className="text-xs font-medium text-[#777477]">{label}</p>{row ? <div className="mt-2 flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-[#191719]">{row.userName || row.userId}</p><p className="mt-1 text-xs text-[#777477]">{row.method} · {date(row.timestamp)}</p><p className="mt-1 text-[11px] text-[#777477]">{row.reference}</p></div><p className="font-mono text-sm font-bold text-[#191719]">{money(row.amountUsd)}</p></div> : <p className="mt-2 text-xs text-[#777477]">No confirmed settlement recorded.</p>}</div>;
}
