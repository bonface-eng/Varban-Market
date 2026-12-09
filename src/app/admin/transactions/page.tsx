'use client';

import AppSelect from '@/components/ui/app-select';

import * as React from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Download, AlertCircle, Loader2 } from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { DataTable } from "@/components/ui/data-table";
import { createColumnHelper } from "@tanstack/react-table";
import { type DataTableFeatures } from "@/components/ui/data-table-features";
import { cn } from "@/app/lib/utils";

type Transaction = {
  id: string; ref: string; type: string; asset: string; amount: number; status: string;
  created_at: number; user_id: string; profiles: { full_name: string; email: string };
};

export default function GlobalLedger() {
  const { formatNumber, formatDate } = useTranslation();
  const { user } = useUser();
  const [data, setData] = React.useState<Transaction[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [schemaError, setSchemaError] = React.useState(false);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [typeFilter, setTypeFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");

  const loadLedger = React.useCallback(async (append = false) => {
    if (!user) return;
    if (append) setLoadingMore(true); else { setLoading(true); setData([]); setNextCursor(null); }
    setSchemaError(false);
    try {
      const params = new URLSearchParams({ view: "ledger", type: typeFilter, status: statusFilter });
      if (append && nextCursor) params.set("cursor", nextCursor);
      const response = await authFetch(user, `/api/admin/transactions?${params.toString()}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load the platform ledger.");
      setData(current => append ? [...current, ...(result.rows || [])] : (result.rows || []));
      setNextCursor(result.nextCursor || null);
    } catch (error) {
      console.error("Ledger load error:", error);
      setSchemaError(true);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [user, typeFilter, statusFilter, nextCursor]);

  React.useEffect(() => { if (user) void loadLedger(false); }, [user, typeFilter, statusFilter]);

  const handleExportCSV = () => {
    if (data.length === 0) return;
    const headers = ["Reference", "User ID", "Name", "Email", "Type", "Asset", "Amount USD", "Status", "Timestamp"];
    const escapeCsv = (value: unknown) => {
      const valueText = String(value ?? "");
      return /[",\r\n]/.test(valueText) ? '"' + valueText.replace(/"/g, '""') + '"' : valueText;
    };
    const rows = data.map(tx => [tx.ref || tx.id, tx.user_id, tx.profiles?.full_name || "", tx.profiles?.email || "",
      tx.type, tx.asset, tx.amount, tx.status, tx.created_at ? new Date(tx.created_at).toISOString() : ""]);
    const blob = new Blob(["\uFEFF", [headers, ...rows].map(row => row.map(escapeCsv).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "varban-platform-ledger-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  };

  const columnHelper = createColumnHelper<DataTableFeatures, Transaction>();
  const columns = columnHelper.columns([
    columnHelper.accessor("ref", { header: "Reference", cell: info => <span className="font-mono font-bold uppercase">{info.getValue() || (info.row.original.id || "").slice(0, 8)}</span> }),
    columnHelper.accessor("profiles.full_name", { id: "entity", header: "Entity", cell: info => <div className="flex flex-col"><span className="font-bold">{info.getValue() || `ID: ${(info.row.original.user_id || "").slice(0, 8)}`}</span><span className="text-[9px] text-[#788596] lowercase font-mono">{info.row.original.profiles?.email}</span></div> }),
    columnHelper.accessor("type", { header: "Context", cell: info => <span className="uppercase text-[10px] font-bold text-[#788596]">{info.getValue()}</span> }),
    columnHelper.accessor("amount", { header: () => <div className="text-right">Value (USD)</div>, cell: info => <div className="text-right font-mono font-bold text-[#172B45]">${formatNumber(info.getValue() || 0, { minimumFractionDigits: 2 })}</div> }),
    columnHelper.accessor("status", { header: "Audit Status", cell: info => { const s = info.getValue(); return <div className="text-center"><span className={cn("inline-flex rounded-full px-2.5 py-0.5 border text-[11px] font-semibold", s === "Confirmed" || s === "Approved" ? "border-[#35B83A]/30 text-[#248F29] bg-[#E7F7E8]" : s === "Rejected" ? "border-[#F3D1D4] text-[#DC2626] bg-[#FDF2F3]" : "border-[#FDE68A] text-[#B45309] bg-[#FFFBEB]")}>{s}</span></div>; } }),
    columnHelper.accessor("created_at", { header: () => <div className="text-right">Settlement Time</div>, cell: info => <div className="text-right font-mono text-[#788596]">{info.getValue() ? formatDate(new Date(info.getValue())) : "---"}</div> }),
  ]);

  return <AuthedLayout title="Platform Ledger" subtitle="Institutional transaction monitoring and auditing conduit">
    <div className="space-y-6">
      {schemaError && <div role="alert" className="rounded-xl p-4 bg-[#FFFBEB] border border-[#FDE68A] flex items-start space-x-3"><AlertCircle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" /><div><p className="text-xs font-semibold text-[#B45309]">Ledger query failed</p><p className="text-xs text-[#788596] leading-relaxed mt-0.5">Unable to load this ledger page. Check admin permissions and the required Firestore index.</p></div></div>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <AppSelect aria-label="Transaction type" value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="rounded-lg border border-[#DDE8DF] bg-white px-3 py-2 text-xs"><option value="ALL">All types</option><option>Deposit</option><option>Crypto Deposit</option><option>Withdrawal</option><option>Crypto Withdrawal</option></AppSelect>
          <AppSelect aria-label="Transaction status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="rounded-lg border border-[#DDE8DF] bg-white px-3 py-2 text-xs"><option value="ALL">All statuses</option><option value="PENDING">Pending</option><option value="SUCCESSFUL">Successful</option><option value="FAILED">Failed / rejected</option></AppSelect>
        </div>
        <button onClick={handleExportCSV} disabled={data.length === 0} className="rounded-lg flex items-center justify-center space-x-2 px-5 py-2.5 bg-[#35B83A] text-white text-xs font-semibold hover:bg-[#2CA331] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"><Download className="w-4 h-4" /><span>Export Loaded CSV</span></button>
      </div>
      {loading ? <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-[#35B83A]" /></div> : <DataTable columns={columns as any} data={data} filterColumn="ref" filterPlaceholder="Search loaded references..." />}
      <div className="flex items-center justify-between text-xs text-[#788596]"><span>Showing {data.length} loaded records · 50 records per server request</span><button onClick={() => void loadLedger(true)} disabled={!nextCursor || loadingMore} className="rounded-lg px-4 py-2 border border-[#DDE8DF] bg-white font-semibold hover:bg-[#F7FBF8] disabled:opacity-40">{loadingMore ? "Loading..." : nextCursor ? "Load more" : "End of results"}</button></div>
    </div>
  </AuthedLayout>;
}
