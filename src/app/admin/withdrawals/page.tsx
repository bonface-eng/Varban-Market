'use client';

/**
 * @fileOverview Admin Withdrawal Approval Queue (Firestore).
 * Allows administrators to review and approve outgoing remittance requests.
 */

import { useState, useEffect } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle, User, Loader2, ShieldAlert } from "lucide-react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { useTranslation } from "@/app/lib/i18n-context";
import { cn } from "@/app/lib/utils";
import StatusDialog, { DialogStatus } from '@/components/shared/StatusDialog';
import AdminConfirmDialog from '@/components/admin/AdminConfirmDialog';


export default function AdminWithdrawalQueue() {
  const { formatDate, formatNumber } = useTranslation();
  const { user } = useUser();
  
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{ tx: any; action: "approve" | "dispatch" | "reject" } | null>(null);
  const [pendingCryptoSettlement, setPendingCryptoSettlement] = useState<any | null>(null);
  const [cryptoTransactionHash, setCryptoTransactionHash] = useState("");
  const [cryptoOnChainConfirmed, setCryptoOnChainConfirmed] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loadError, setLoadError] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  
  const [dialog, setDialog] = useState<{ status: DialogStatus; title: string; message: string }>({
    status: null,
    title: '',
    message: ''
  });

  const loadWithdrawals = async (append = false) => {
    if (!user) return;
    if (append) setLoadingMore(true); else { setLoading(true); setWithdrawals([]); setNextCursor(null); }
    setLoadError("");
    try {
      const params = new URLSearchParams({ view: "withdrawals", status: statusFilter });
      if (append && nextCursor) params.set("cursor", nextCursor);
      const response = await authFetch(user, `/api/admin/transactions?${params.toString()}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Withdrawal history could not be loaded.");
      setWithdrawals(current => append ? [...current, ...(result.rows || [])] : (result.rows || []));
      setNextCursor(result.nextCursor || null);
    } catch (error) {
      console.error("Withdrawal load error:", error);
      setLoadError(error instanceof Error ? error.message : "Withdrawal history could not be loaded.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (user) void loadWithdrawals(false);
  }, [user, statusFilter]);

  const statusGroup = (status: string) => {
    const value = String(status || "").toLowerCase();
    if (["paid", "successful", "completed", "payout completed", "confirmed"].includes(value)) return "SUCCESSFUL";
    if (value.includes("reject") || value.includes("fail") || value.includes("refund") || value.includes("reconciliation") || value.includes("cancel")) return "FAILED";
    return "PENDING";
  };
  const visibleWithdrawals = withdrawals;

  const runWithdrawalAction = (tx: any, action: "approve" | "dispatch" | "reject") => {
    if (!user || isSyncing) return;
    setPendingAction({ tx, action });
  };

  const startCryptoSettlement = (tx: any) => {
    if (!user || isSyncing) return;
    setCryptoTransactionHash("");
    setCryptoOnChainConfirmed(false);
    setPendingCryptoSettlement(tx);
  };

  const executeCryptoSettlement = async () => {
    if (!user || !pendingCryptoSettlement || isSyncing) return;
    const tx = pendingCryptoSettlement;
    const transactionHash = cryptoTransactionHash.trim();
    if (!/^[a-fA-F0-9]{64}$/.test(transactionHash) || !cryptoOnChainConfirmed) return;
    setIsSyncing(tx.id);
    try {
      const response = await authFetch(user, "/api/admin/withdrawals/crypto-settle", {
        method: "POST",
        body: JSON.stringify({ uid: tx.user_id, transactionId: tx.id, transactionHash, confirmOnChain: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Crypto settlement failed.");
      setPendingCryptoSettlement(null);
      setDialog({ status: "success", title: "Crypto Withdrawal Settled", message: "Transaction hash recorded after on-chain confirmation." });
      await loadWithdrawals(false);
    } catch (error) {
      setPendingCryptoSettlement(null);
      setDialog({ status: "error", title: "Crypto Settlement Failed", message: error instanceof Error ? error.message : "Please reconcile the transfer." });
    } finally {
      setIsSyncing(null);
    }
  };

  const executeWithdrawalAction = async () => {
    if (!user || !pendingAction || isSyncing) return;
    const { tx, action } = pendingAction;
    setIsSyncing(tx.id);
    try {
      const endpoint = action === "dispatch" ? "/api/admin/withdrawals/dispatch" : "/api/admin/withdrawals/review";
      const response = await authFetch(user, endpoint, {
        method: "POST",
        body: JSON.stringify({ uid: tx.user_id, transactionId: tx.id, action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The withdrawal action could not be completed.");
      setPendingAction(null);
      setDialog({
        status: "success",
        title: action === "dispatch" ? "Payout Submitted" : action === "approve" ? "Withdrawal Approved" : "Withdrawal Rejected",
        message: action === "dispatch"
          ? "Safaricom accepted the payout request for processing. This is not proof of payment; the transaction will be marked paid only after a matching successful result callback."
          : action === "approve" ? "Approved for a separate payout dispatch decision. No money has been sent yet." : "The withdrawal was rejected and its reserved USD amount was refunded.",
      });
      await loadWithdrawals(false);
    } catch (error) {
      setPendingAction(null);
      setDialog({ status: "error", title: "Withdrawal Action Failed", message: error instanceof Error ? error.message : "Please try again." });
    } finally {
      setIsSyncing(null);
    }
  };

  return (
    <AuthedLayout title="Withdrawal Queue" subtitle="Oversight for outgoing capital remittance">
      <div className="space-y-6">
        {loadError && <p role="alert" className="border border-[#C43D3D]/30 bg-[#C43D3D]/5 p-3 text-xs text-[#C43D3D]">Withdrawal history unavailable: {loadError}</p>}
        <AdminConfirmDialog
          open={!!pendingAction || !!pendingCryptoSettlement}
          title={pendingCryptoSettlement ? "Record verified USDT settlement?" : pendingAction?.action === "dispatch" ? "Dispatch payout?" : pendingAction?.action === "approve" ? "Approve withdrawal?" : "Reject withdrawal?"}
          message={pendingCryptoSettlement ? "Only continue after independently confirming the successful USDT TRC20 transfer on-chain, including the exact destination address and amount. Recording a hash does not send funds." : pendingAction ? (pendingAction.action === "dispatch"
            ? `Send KES ${Number(pendingAction.tx.meta_data?.payoutAmountKes || 0).toLocaleString("en-KE")} to ${pendingAction.tx.meta_data?.payoutPhone || "the saved recipient"}? Verify the recipient and amount before proceeding.`
            : pendingAction.action === "approve" ? "Approve this withdrawal for a later payout dispatch? No payment will be sent by approval." : "Reject this withdrawal and refund the reserved USD balance?") : ""}
          confirmLabel={pendingCryptoSettlement ? "Record settlement" : pendingAction?.action === "dispatch" ? "Dispatch payout" : pendingAction?.action === "approve" ? "Approve for payout" : "Reject and refund"}
          confirmDisabled={!!pendingCryptoSettlement && (!/^[a-fA-F0-9]{64}$/.test(cryptoTransactionHash.trim()) || !cryptoOnChainConfirmed)}
          children={pendingCryptoSettlement ? <>
            <label className="block text-xs font-semibold text-[#263445]" htmlFor="crypto-settlement-hash">TRON transaction hash</label>
            <input id="crypto-settlement-hash" value={cryptoTransactionHash} onChange={(event) => setCryptoTransactionHash(event.target.value)} autoComplete="off" spellCheck={false} placeholder="64-character transaction hash" className="w-full border border-[#DDE8DF] bg-white px-3 py-2.5 font-mono text-xs text-[#172B45] outline-none focus:border-[#172B45]" />
            <label className="flex items-start gap-2 text-xs leading-5 text-[#263445]">
              <input type="checkbox" checked={cryptoOnChainConfirmed} onChange={(event) => setCryptoOnChainConfirmed(event.target.checked)} className="mt-1" />
              I independently verified the successful transfer, exact amount and destination on-chain.
            </label>
          </> : null}
          tone={pendingAction?.action === "reject" ? "danger" : "default"}
          busy={!!isSyncing}
          onCancel={() => { setPendingAction(null); setPendingCryptoSettlement(null); }}
          onConfirm={pendingCryptoSettlement ? executeCryptoSettlement : executeWithdrawalAction}
        />
        <StatusDialog 
          status={dialog.status} 
          title={dialog.title} 
          message={dialog.message} 
          onClose={() => setDialog({ ...dialog, status: null })} 
        />

        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "PENDING", "SUCCESSFUL", "FAILED"].map(status => (
            <button key={status} onClick={() => setStatusFilter(status)} className={cn("px-4 py-2 rounded-lg border text-xs font-semibold transition-colors", statusFilter === status ? "border-[#35B83A] bg-[#35B83A] text-white" : "border-[#DDE8DF] bg-white text-[#788596] hover:bg-[#F7FBF8]")}>
              {status}
            </button>
          ))}
        </div>
        <Card className="bg-white border-[#DDE8DF] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[950px]">
              <thead className="bg-[#F7FBF8] border-b border-[#DDE8DF] text-xs font-semibold text-[#788596]">
                <tr>
                  <th className="p-4">Recipient Profile</th>
                  <th className="p-4">Remittance Value</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Destination Protocol</th>
                  <th className="p-4">Requested</th>
                  <th className="p-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE8DF] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-20 text-center">
                      <Loader2 className="w-8 h-8 text-[#35B83A] animate-spin mx-auto mb-2" />
                      <span className="text-[10px] font-bold uppercase text-[#788596]">Syncing Risk Queue...</span>
                    </td>
                  </tr>
                 ) : visibleWithdrawals.length === 0 ? (
                  <tr><td colSpan={6} className="p-16 text-center text-[#788596] uppercase font-bold tracking-widest">No withdrawals in this status.</td></tr>
                ) : visibleWithdrawals.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F0F8F2] transition-colors">
                    <td className="p-4">
                      <div className="flex items-center space-x-3">
                        <User className="w-4 h-4 text-[#35B83A]" />
                        <div>
                          <span className="font-bold block text-[#172B45]">{tx.profiles?.full_name || (tx.user_id || "").slice(0, 8)}</span>
                          <span className="text-[9px] text-[#788596] font-mono lowercase">{tx.profiles?.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-mono font-bold text-[#C43D3D]">
                      ${formatNumber(tx.amount || 0, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-4"><span className={cn("inline-flex px-2 py-1 border text-[9px] font-bold uppercase", statusGroup(tx.status) === "SUCCESSFUL" ? "border-[#35B83A] text-[#35B83A] bg-[#35B83A]/5" : statusGroup(tx.status) === "FAILED" ? "border-[#C43D3D] text-[#C43D3D] bg-[#C43D3D]/5" : "border-[#C9A227] text-[#9A7410] bg-[#C9A227]/5")}>{tx.status || "Pending"}</span><span className="block mt-1 text-[9px] text-[#788596]">{tx.meta_data?.payoutState || "—"}</span></td>
                    <td className="p-4 font-mono text-[10px] text-[#788596]">
                      <span className="block font-bold text-[#172B45] uppercase tracking-tighter">{tx.meta_data?.method === "USDT_TRC20" ? "USDT · TRC20" : "M-PESA B2C · KES " + Number(tx.meta_data?.payoutAmountKes || 0).toLocaleString("en-KE")}</span>
                      <span className="truncate max-w-[220px] block">{tx.meta_data?.payoutAddress || tx.meta_data?.payoutPhone || "Recipient missing"}</span>
                      {tx.meta_data?.method === "USDT_TRC20" && <span className="block text-[9px] text-[#9A7410]">15-minute settlement target</span>}
                    </td>
                    <td className="p-4 text-[#788596] font-mono text-[10px]">
                      {tx.created_at ? formatDate(new Date(tx.created_at)) : '---'}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex justify-center space-x-2">
                        {tx.status === "Pending Verification" && tx.meta_data?.payoutState === "AWAITING_ADMIN_APPROVAL" && <>
                        <button onClick={() => runWithdrawalAction(tx, "approve")} disabled={!!isSyncing} className="rounded-lg px-3 py-1.5 bg-[#35B83A] hover:bg-[#2CA331] text-white text-xs font-semibold transition-colors">Approve</button><button onClick={() => runWithdrawalAction(tx, "reject")} disabled={!!isSyncing} className="rounded-lg p-1.5 border border-[#F3D1D4] bg-[#FDF2F3] text-[#DC2626] hover:bg-[#DC2626] hover:text-white transition-colors" title="Reject and refund"><XCircle className="w-4 h-4" /></button>
                        </>}
                        {tx.status === "Approved" && tx.meta_data?.payoutState === "APPROVED_AWAITING_DISPATCH" && (tx.meta_data?.method === "USDT_TRC20" ? <button onClick={() => startCryptoSettlement(tx)} disabled={!!isSyncing} className="rounded-lg px-3 py-1.5 bg-[#172B45] hover:bg-[#263445] text-white text-xs font-semibold transition-colors">Record TRC20 settlement</button> : <button onClick={() => runWithdrawalAction(tx, "dispatch")} disabled={!!isSyncing} className="rounded-lg px-3 py-1.5 bg-[#172B45] hover:bg-[#263445] text-white text-xs font-semibold transition-colors">Dispatch payout</button>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="flex justify-end"><button onClick={() => void loadWithdrawals(true)} disabled={!nextCursor || loadingMore} className="px-4 py-2 border border-[#DDE8DF] text-xs font-bold uppercase tracking-wider disabled:opacity-40">{loadingMore ? "Loading..." : nextCursor ? "Load more withdrawals" : "End of results"}</button></div>
        <div className="p-4 bg-[#172B45]/5 border border-[#DDE8DF] flex items-start space-x-3">
          <ShieldAlert className="w-4 h-4 text-[#C43D3D] shrink-0 mt-0.5" />
          <p className="text-[9px] text-[#788596] uppercase font-bold leading-relaxed">
            Approval and payout dispatch are separate. Dispatch requires MPESA_B2C_ENABLED=true and valid Daraja B2C credentials. Dispatch sends the approved payout through Safaricom. An initiation acknowledgement is not proof of payment; only a correlated successful result callback with matching amount, recipient and receipt marks it Paid. Timeouts require manual reconciliation.
          </p>
        </div>
      </div>
    </AuthedLayout>
  );
}
