'use client';

import React, { useState, useEffect, useMemo } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Search, Loader2 } from "lucide-react";
import { useFirestore, useUser } from "@/firebase";
import { collection, getDocs } from "firebase/firestore";
import KycReviewPanel from "@/components/admin/KycReviewPanel";
import { getProfileGaps } from "@/app/lib/profile-completion";
import { cn } from "@/app/lib/utils";

const toMillis = (ts: any): number => {
  try {
    if (!ts) return 0;
    if (typeof ts.toMillis === "function") return ts.toMillis();
    if (typeof ts.toDate === "function") return ts.toDate().getTime();
    const d = new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch { return 0; }
};

export default function AdminKycApprovalsPage() {
  const db = useFirestore();
  const { user: adminUser } = useUser();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeFilter, setActiveFilter] = useState('Pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectUser, setInspectUser] = useState<any | null>(null);
  
  const loadEntities = async () => {
    if (!db) return;
    setLoading(true);
    setLoadError("");
    try {
      const snap = await getDocs(collection(db, 'users'));
      const rows = snap.docs.map(d => {
        const x: any = d.data() || {};
        return {
          id: d.id,
          full_name: x.profile?.fullName || [x.profile?.firstName, x.profile?.lastName].filter(Boolean).join(" ") || "",
          email: x.profile?.email || "",
          country: x.profile?.country || "",
          verification_status: x.status?.verificationStatus || "Not Verified",
          created: toMillis(x.profile?.createdAt) || toMillis(x.status?.createdAt),
          incomplete: getProfileGaps(x).length,
          data: x,
        };
      }).sort((a, b) => b.created - a.created);
      setUsers(rows);
    } catch (error) {
      console.error("KYC load error:", error);
      setUsers([]);
      setLoadError(error instanceof Error ? error.message : "KYC records could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntities();
  }, [db]);

  // The review panel saves the decision itself (status, reason, notification, audit log).
  // Here we only refresh the row so the list reflects it.
  const onDecided = (uid: string, status: "Verified" | "Rejected") => {
    setUsers(prev => prev.map(u => (u.id === uid ? { ...u, verification_status: status, data: { ...u.data, status: { ...(u.data?.status || {}), verificationStatus: status } } } : u)));
  };

  const filteredUsers = useMemo(() => {
    if (!users) return [];
    return users.filter(u => {
      const status = u.verification_status || "Not Verified";
      if (activeFilter !== "All" && activeFilter !== status) return false;
      const q = searchQuery.toLowerCase();
      return (u.full_name || "").toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q);
    });
  }, [users, activeFilter, searchQuery]);

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "Pending": return "border-[#FDE68A] text-[#B45309] bg-[#FFFBEB]";
      case "Verified": return "border-[#35B83A]/30 text-[#248F29] bg-[#E7F7E8]";
      case "Rejected": return "border-[#F3D1D4] text-[#DC2626] bg-[#FDF2F3]";
      default: return "border-[#DDE8DF] text-[#788596] bg-[#F0F8F2]";
    }
  };

  return (
    <AuthedLayout title="KYC Approvals" subtitle="Institutional Identity Verification Desk">
      <div className={cn("grid gap-6 items-start", inspectUser ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]" : "grid-cols-1")}>
      <div className="space-y-6 min-w-0">
        {loadError && <div role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-3 text-xs text-[#DC2626]">KYC queue unavailable: {loadError}</div>}
        <Card className="p-4 bg-white border-[#DDE8DF] flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            {['All', 'Pending', 'Verified', 'Rejected'].map(f => (
              <button 
                key={f} 
                onClick={() => setActiveFilter(f)} 
                className={cn(
                  "flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-semibold border transition-colors", 
                  activeFilter === f ? "bg-[#35B83A] text-white border-[#35B83A]" : "text-[#788596] border-[#DDE8DF] hover:bg-[#F7FBF8] hover:text-[#172B45]"
                )}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="relative max-w-sm w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#788596]" />
            <input 
              value={searchQuery} 
              onChange={e => setSearchQuery(e.target.value)} 
              placeholder="Filter entities..." 
              className="w-full rounded-lg pl-9 pr-4 py-2 bg-[#F7FBF8] border border-[#DDE8DF] text-xs text-[#172B45] focus:outline-none focus:border-[#35B83A]" 
            />
          </div>
        </Card>

        <Card className="bg-white border-[#DDE8DF] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead className="bg-[#F7FBF8] border-b border-[#DDE8DF] text-xs font-semibold text-[#788596]">
                <tr>
                  <th className="p-4">Entity profile</th>
                  <th className="p-4">Contact email</th>
                  <th className="p-4 text-center">Audit status</th>
                  <th className="p-4 text-center">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFE8] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="p-20 text-center">
                      <Loader2 className="w-7 h-7 text-[#35B83A] animate-spin mx-auto mb-2" />
                      <span className="text-xs font-medium text-[#788596]">Loading verification requests...</span>
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr><td colSpan={4} className="p-16 text-center text-[#788596] text-sm">No verification requests match this filter.</td></tr>
                ) : filteredUsers.map(u => (
                  <tr key={u.id} className="hover:bg-[#F7FBF8] transition-colors">
                    <td className="p-4">
                      <span className="font-semibold block text-[#172B45]">{u.full_name || "Unnamed Entity"}</span>
                      {u.incomplete > 0 && <span className="text-[11px] font-medium text-[#DC2626] block">Profile incomplete</span>}
                      <span className="text-[11px] text-[#788596] font-mono">{u.id.slice(0, 12).toUpperCase()}</span>
                    </td>
                    <td className="p-4 font-mono text-[#788596] lowercase">{u.email}</td>
                    <td className="p-4 text-center">
                      <span className={cn("inline-flex rounded-full px-2.5 py-0.5 border text-[11px] font-semibold", getStatusBadge(u.verification_status))}>
                        {u.verification_status || "Not Verified"}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <button 
                        onClick={() => setInspectUser(u)} 
                        className="rounded-lg bg-[#E7F7E8] hover:bg-[#35B83A] hover:text-white px-3 py-1.5 text-xs font-semibold text-[#248F29] transition-colors"
                      >
                        Review Evidence
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {inspectUser && (
        <KycReviewPanel
          key={inspectUser.id}
          db={db}
          admin={adminUser}
          target={{ id: inspectUser.id, data: inspectUser.data }}
          onClose={() => setInspectUser(null)}
          onDecided={onDecided}
        />
      )}
      </div>
    </AuthedLayout>
  );
}