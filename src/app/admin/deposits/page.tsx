'use client';

/**
 * @fileOverview Admin Deposit Verification Queue (Firestore).
 * Allows administrators to review submitted TxHashes and confirm crypto deposits.
 * Resilient to missing schema relationships.
 */

import { useState, useEffect } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { CheckCircle2, XCircle, ExternalLink, Loader2, Database, AlertCircle } from "lucide-react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { useTranslation } from "@/app/lib/i18n-context";
import { cn } from "@/app/lib/utils";
import StatusDialog, { DialogStatus } from '@/components/shared/StatusDialog';
import AdminConfirmDialog from '@/components/admin/AdminConfirmDialog';


export default function AdminDepositQueue() {
  const { formatDate, formatNumber } = useTranslation();
  const { user } = useUser();
  
  const [deposits, setDeposits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState<string | null>(null);
  const [pendingReview, setPendingReview] = useState<{ tx: any; action: "approve" | "reject" } | null>(null);
  const [schemaError, setSchemaError] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [verifiedAmounts, setVerifiedAmounts] = useState<Record<string, string>>({});
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  
  const [dialog, setDialog] = useState<{ status: DialogStatus; title: string; message: string }>({
    status: null,
    title: '',
    message: ''
  });

  const loadDeposits = async (append = false) => {
    if (!user) return;
    if (append) setLoadingMore(true); else { setLoading(true); setDeposits([]); setNextCursor(null); }
    setSchemaError(false);
    try {
      const params = new URLSearchParams({ view: "deposits", status: statusFilter });
      if (append && nextCursor) params.set("cursor", nextCursor);
      const response = await authFetch(user, `/api/admin/transactions?${params.toString()}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Deposit queue could not be loaded.");
      setDeposits(current => append ? [...current, ...(result.rows || [])] : (result.rows || []));
      setNextCursor(result.nextCursor || null);
    } catch (error) {
      console.error("Deposit load error:", error);
      setSchemaError(true);
      if (!append) setDeposits([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (user) void loadDeposits(false);
  }, [user, statusFilter]);

  const statusGroup = (status: string) => {
    const value = String(status || "").toLowerCase();
    if (["confirmed", "approved", "successful", "completed", "paid"].includes(value)) return "SUCCESSFUL";
    if (value.includes("reject") || value.includes("fail") || value.includes("cancel")) return "FAILED";
    return "PENDING";
  };
  const visibleDeposits = deposits;

  const reviewTransaction = (tx: any, action: "approve" | "reject") => {
    if (isSyncing) return;
    setPendingReview({ tx, action });
  };

  const executeReviewTransaction = async () => {
    if (!pendingReview || isSyncing) return;
    const { tx, action } = pendingReview;
    setIsSyncing(tx.id);
    try {
      const response = await authFetch(user, "/api/admin/transactions/review", {
        method: "POST",
        body: JSON.stringify({
          userId: tx.user_id,
          transactionId: tx.id,
          action,
          confirmedOnChain: action === "approve" && tx.type === "Crypto Deposit",
          verifiedAmountUsdt: verifiedAmounts[tx.id] || "",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Transaction review failed.");
      setPendingReview(null);
      setDialog({
        status: "success",
        title: action === "approve" ? "Deposit Confirmed" : "Deposit Rejected",
        message: action === "approve" ? "The verified deposit and balance update were committed together." : "The deposit was rejected without changing the account balance.",
      });
      await loadDeposits(false);
    } catch (error) {
      setPendingReview(null);
      setDialog({ status: "error", title: "Review Failed", message: error instanceof Error ? error.message : "The ledger could not be updated." });
    } finally {
      setIsSyncing(null);
    }
  };

  return (
    <AuthedLayout title="Deposit Verification" subtitle="Reviewing provider-confirmed M-Pesa and on-chain crypto deposits">
      <div className="space-y-6">
        <AdminConfirmDialog
          open={!!pendingReview}
          title={pendingReview?.action === "approve" ? "Approve deposit?" : "Reject deposit?"}
          message={pendingReview ? (pendingReview.action === "approve"
            ? (pendingReview.tx.type === "Crypto Deposit"
              ? `Before approving, verify on TronScan that this is a successful TRC20 USDT transfer to the Varban deposit address, that the token contract is the official TRON USDT contract, that sufficient confirmations exist, and that the actual received amount equals ${pendingReview.tx.meta_data?.amountUsdt} USDT. The account will then be credited with the verified USDT amount in USD.`
              : `Confirm Safaricom STK Query result code 0, receipt number, checkout request ID, KES amount and exchange-rate reconciliation before approving this M-Pesa deposit.`)
            : "Reject this deposit submission? The account balance will not be credited.") : ""}
          confirmLabel={pendingReview?.action === "approve" ? "Approve deposit" : "Reject deposit"}
          tone={pendingReview?.action === "reject" ? "danger" : "default"}
          busy={!!isSyncing}
          onCancel={() => setPendingReview(null)}
          onConfirm={executeReviewTransaction}
        />
        <StatusDialog 
          status={dialog.status} 
          title={dialog.title} 
          message={dialog.message} 
          onClose={() => setDialog({ ...dialog, status: null })} 
        />

        {schemaError && (
          <div className="p-4 bg-[#C9A227]/5 border border-[#C9A227]/20 flex items-start space-x-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-[#C9A227] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#C9A227] uppercase tracking-widest">Deposit query failed</p>
              <p className="text-[10px] text-[#6B7280] leading-relaxed">
                Unable to load the deposit queue. Check admin permissions and indexes.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "PENDING", "SUCCESSFUL", "FAILED"].map(status => (
            <button key={status} onClick={() => setStatusFilter(status)} className={cn("px-4 py-2 border text-[10px] font-bold uppercase tracking-widest", statusFilter === status ? "border-[#0A0A0A] bg-[#0A0A0A] text-white" : "border-[#E4E4E4] bg-white text-[#6B7280]")}>
              {status}
            </button>
          ))}
        </div>
        <Card className="bg-white border-[#E4E4E4] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[950px]">
              <thead className="bg-[#F7F7F5] border-b border-[#E4E4E4] text-[9px] font-bold uppercase text-[#6B7280] tracking-widest">
                <tr>
                  <th className="p-4">Entity & Network</th>
                  <th className="p-4">Amount (USD)</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Evidence Hash</th>
                  <th className="p-4">Submitted</th>
                  <th className="p-4 text-center">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E4] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-20 text-center">
                      <Loader2 className="w-8 h-8 text-[#0055FF] animate-spin mx-auto mb-2" />
                      <span className="text-[10px] font-bold uppercase text-[#6B7280]">Querying Ledger...</span>
                    </td>
                  </tr>
                 ) : visibleDeposits.length === 0 ? (
                  <tr><td colSpan={6} className="p-16 text-center text-[#6B7280] uppercase font-bold tracking-widest">No deposits in this status.</td></tr>
                ) : visibleDeposits.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="p-4">
                      <span className="font-bold block text-[#0A0A0A]">{tx.profiles?.full_name || `ID: ${(tx.user_id || "").slice(0, 8)}`}</span>
                      <span className="text-[9px] text-[#6B7280] uppercase font-mono tracking-tighter">{tx.asset}{tx.meta_data?.network ? ` · ${tx.meta_data.network}` : ""}</span>
                      {tx.meta_data?.amountUsdt != null && <span className="mt-1 block text-[10px] font-semibold text-[#027A48]">{Number(tx.meta_data.amountUsdt).toLocaleString("en-US", { maximumFractionDigits: 6 })} USDT · 1:1 USD reference</span>}
                      {tx.meta_data?.destinationAddress && <span className="mt-1 block max-w-[220px] break-all text-[9px] text-[#667085]">To: {tx.meta_data.destinationAddress}</span>}
                      {tx.meta_data?.tokenContract && <span className="mt-1 block max-w-[220px] break-all text-[9px] text-[#667085]">Contract: {tx.meta_data.tokenContract}</span>}
                    </td>
                    <td className="p-4 font-mono font-bold text-[#16835B]">
                      ${formatNumber(tx.amount || 0, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-4"><span className={cn("inline-flex px-2 py-1 border text-[9px] font-bold uppercase", statusGroup(tx.status) === "SUCCESSFUL" ? "border-[#16835B] text-[#16835B] bg-[#16835B]/5" : statusGroup(tx.status) === "FAILED" ? "border-[#C43D3D] text-[#C43D3D] bg-[#C43D3D]/5" : "border-[#C9A227] text-[#9A7410] bg-[#C9A227]/5")}>{tx.status || "Pending"}</span></td>
                    <td className="p-4">
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] font-mono text-[#6B7280] truncate max-w-[120px]">{tx.meta_data?.txHash || "NO_HASH"}</span>
                        <a href={`https://tronscan.org/#/transaction/${tx.meta_data?.txHash}`} target="_blank" rel="noopener noreferrer" aria-label="Open transaction in TronScan" className="text-[#0055FF] hover:opacity-70">
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </td>
                    <td className="p-4 text-[#6B7280] font-mono text-[10px]">
                      {tx.created_at ? formatDate(new Date(tx.created_at)) : '---'}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex flex-col items-center space-y-2">
                                        {tx.status === "Pending Verification" && <>
                        {tx.type === "Crypto Deposit" && <input
                          aria-label={`Verified USDT amount for transaction ${tx.id}`}
                          type="number"
                          min="0.000001"
                          step="0.000001"
                          placeholder="Verified USDT"
                          value={verifiedAmounts[tx.id] || ""}
                          onChange={event => setVerifiedAmounts(current => ({ ...current, [tx.id]: event.target.value }))}
                          className="mb-2 w-28 rounded border border-[#D0D5DD] px-2 py-1.5 text-[10px] font-mono"
                        />}
                        <button 
                          onClick={() => reviewTransaction(tx, "approve")} 
                          disabled={!!isSyncing || (tx.type === "Crypto Deposit" && (!verifiedAmounts[tx.id] || Math.abs(Number(verifiedAmounts[tx.id]) - Number(tx.meta_data?.amountUsdt)) > 0.000001))}
                          className="p-2.5 bg-[#16835B] text-white hover:bg-[#0A0A0A] transition-colors shadow-sm disabled:opacity-30"
                          title="Verify & Fund"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => reviewTransaction(tx, "reject")} 
                          disabled={!!isSyncing}
                          className="p-2.5 border border-[#E4E4E4] text-[#C43D3D] hover:bg-[#C43D3D] hover:text-white transition-colors disabled:opacity-30"
                          title="Reject Transaction"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                        </>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="flex justify-end"><button onClick={() => void loadDeposits(true)} disabled={!nextCursor || loadingMore} className="px-4 py-2 border border-[#E4E4E4] bg-white text-[10px] font-bold uppercase tracking-widest disabled:opacity-40">{loadingMore ? "Loading..." : nextCursor ? "Load more deposits" : "End of results"}</button></div>
        <div className="p-4 bg-[#F7F7F5] border border-[#E4E4E4] flex items-start space-x-3">
          <Database className="w-4 h-4 text-[#0055FF] shrink-0 mt-0.5" />
          <p className="text-[9px] text-[#6B7280] uppercase font-bold leading-relaxed">
            Crypto requires independent TRON transaction, destination and token-contract verification. M-Pesa requires matching Safaricom STK Query confirmation and receipt evidence.
          </p>
        </div>
      </div>
    </AuthedLayout>
  );
}