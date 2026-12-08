'use client';

/**
 * @fileOverview User Directory (TanStack v9 Overhaul).
 * Regulatory oversight and entity management.
 */

import * as React from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { UserCog } from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import { useUser } from "@/firebase";
import Link from "next/link";
import { authFetch } from "@/app/lib/auth-fetch";
import { DataTable } from "@/components/ui/data-table";
import { createColumnHelper } from "@tanstack/react-table";
import { type DataTableFeatures } from "@/components/ui/data-table-features";
import { cn } from "@/app/lib/utils";
import StatusDialog, { DialogStatus } from '@/components/shared/StatusDialog';
import AdminConfirmDialog from '@/components/admin/AdminConfirmDialog';


type UserProfile = {
  id: string;
  full_name: string;
  email: string;
  verification_status: string;
  role: string;
  real_balance: number;
  demo_balance: number;
};

export default function UserManagement() {
  const { formatNumber } = useTranslation();
  const { user } = useUser();
  
  const [data, setData] = React.useState<UserProfile[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isProcessing, setIsProcessing] = React.useState<string | null>(null);
  const [pendingRole, setPendingRole] = React.useState<{ userId: string; currentRole: string } | null>(null);
  
  const [dialog, setDialog] = React.useState<{ status: DialogStatus; title: string; message: string }>({
    status: null,
    title: '',
    message: ''
  });

  const loadUsers = async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const response = await authFetch(user, "/api/admin/clients", { method: "GET", cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Client directory could not be loaded.");
      setData(Array.isArray(result.clients) ? result.clients : []);
    } catch (e) {
      setDialog({ status: "error", title: "Client Directory Unavailable", message: e instanceof Error ? e.message : "Could not load client accounts." });
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadUsers();
  }, [user]);

  const handleToggleRole = (userId: string, currentRole: string) => {
    if (!user || isProcessing) return;
    setPendingRole({ userId, currentRole });
  };

  const confirmRoleChange = async () => {
    if (!user || !pendingRole || isProcessing) return;
    const { userId, currentRole } = pendingRole;
    const nextRole = currentRole === "Admin" ? "Trader" : "Admin";
    setIsProcessing(userId);
    try {
      const response = await authFetch(user, "/api/admin/users/role", {
        method: "POST",
        body: JSON.stringify({ userId, role: nextRole }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Role update failed.");
      setPendingRole(null);
      await loadUsers();
    } catch (error) {
      setPendingRole(null);
      setDialog({ status: "error", title: "Update Failed", message: error instanceof Error ? error.message : "Failed to modify role authority." });
    } finally {
      setIsProcessing(null);
    }
  };

  const columnHelper = createColumnHelper<DataTableFeatures, UserProfile>();

  const columns = columnHelper.columns([
    columnHelper.accessor("full_name", {
      header: "Entity Profile",
      cell: info => (
        <div className="flex flex-col">
          <span className="font-bold">{info.getValue() || "Unnamed Entity"}</span>
          <span className="text-[9px] text-[#6B7280] font-mono">{info.row.original.id.slice(0, 12).toUpperCase()}</span>
        </div>
      ),
    }),
    columnHelper.accessor("email", {
      header: "Contact Domain",
      cell: info => <span className="font-mono text-[#6B7280]">{info.getValue()}</span>,
    }),
    columnHelper.accessor("verification_status", {
      header: "KYC Status",
      cell: info => {
        const v = info.getValue();
        return (
          <div className="text-center">
            <span className={cn(
              "px-2 py-0.5 border text-[9px] font-bold uppercase tracking-wider",
              v === 'Verified' ? "border-[#16835B] text-[#16835B] bg-[#16835B]/5" : "border-[#C9A227] text-[#C9A227] bg-[#C9A227]/5"
            )}>
              {v || "Not Verified"}
            </span>
          </div>
        )
      },
    }),
    columnHelper.accessor("role", {
      header: "Authority",
      cell: info => (
        <button 
          onClick={() => handleToggleRole(info.row.original.id, info.getValue())}
          disabled={isProcessing === info.row.original.id}
          aria-label={`Change ${info.row.original.full_name || "client"} role from ${info.getValue()}`}
          className={cn(
            "px-3 py-1 border text-[9px] font-bold uppercase transition-all flex items-center gap-1.5 mx-auto shadow-sm",
            info.getValue() === 'Admin' ? "bg-[#0A0A0A] text-white border-[#0A0A0A]" : "bg-white text-[#6B7280] border-[#E4E4E4] hover:bg-[#F7F7F5]"
          )}
        >
          <UserCog className="w-3 h-3" />
          <span>{isProcessing === info.row.original.id ? "Saving…" : info.getValue() || "Trader"}</span>
        </button>
      ),
    }),
    columnHelper.accessor("real_balance", {
      header: () => <div className="text-right">REAL Balance (USD)</div>,
      cell: info => <div className="text-right font-mono font-bold text-[#0A0A0A]">${formatNumber(info.getValue() || 0, { minimumFractionDigits: 2 })}</div>,
    }),
    columnHelper.accessor("demo_balance", {
      header: () => <div className="text-right">DEMO Balance (USD)</div>,
      cell: info => <div className="text-right font-mono font-bold text-[#6B7280]">${formatNumber(info.getValue() || 0, { minimumFractionDigits: 2 })}</div>,
    }),
    columnHelper.display({
      id: "actions",
      header: "KYC Review",
      cell: info => (
        <Link
          href="/admin/kyc-approvals"
          className="text-[9px] font-bold uppercase tracking-widest text-[#0055FF] underline decoration-2 underline-offset-4 hover:text-[#0A0A0A] transition-colors"
        >
          Review submission
        </Link>
      ),
    }),
  ]);

  return (
    <AuthedLayout title="User Directory" subtitle="Regulatory oversight and entity management">
      <div className="space-y-6">
        <AdminConfirmDialog
          open={!!pendingRole}
          title="Change account authority?"
          message={pendingRole ? `Change this user's role to ${pendingRole.currentRole === "Admin" ? "Trader" : "Admin"}? This updates the account's administrative permissions.` : ""}
          confirmLabel="Update role"
          tone="danger"
          busy={!!isProcessing}
          onCancel={() => setPendingRole(null)}
          onConfirm={confirmRoleChange}
        />
        <StatusDialog 
          status={dialog.status} 
          title={dialog.title} 
          message={dialog.message} 
          onClose={() => setDialog({ ...dialog, status: null })} 
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E4E4E4] bg-white px-4 py-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">Client account balances</p>
            <p className="text-[10px] text-[#6B7280]">REAL funds and DEMO practice funds are shown separately. DEMO balances are not withdrawable.</p>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">{loading ? "Loading accounts…" : `${data.length} accounts loaded`}</span>
        </div>
        <DataTable 
          columns={columns as any} 
          data={data} 
          filterColumn="full_name" 
          filterPlaceholder="Search entities..." 
        />
      </div>
    </AuthedLayout>
  );
}