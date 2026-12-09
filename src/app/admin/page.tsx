'use client';

import { useState, useEffect } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { ShieldAlert, Users, DollarSign, Activity, TrendingUp, ArrowRight, Loader2 } from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import Link from "next/link";

/**
 * @fileOverview Administrative Oversight Node (Firestore).
 * Provides platform-wide metrics derived from real-time database aggregates.
 */


export default function AdminDashboard() {
  const { formatNumber } = useTranslation();
  const { user } = useUser();
  
  const [metrics, setMetrics] = useState({
    totalBalance: 0,
    totalDemoBalance: 0,
    userCount: 0,
    verifiedCount: 0,
    recentUsers: [] as any[]
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    if (!user) { setLoading(false); return; }
    (async () => {
      setLoading(true);
      try {
        setLoadError("");
        const response = await authFetch(user, "/api/admin/overview", { method: "GET", cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Platform overview could not be loaded.");
        if (active) {
          setMetrics({
            totalBalance: Number(result.totalBalance) || 0,
            totalDemoBalance: Number(result.totalDemoBalance) || 0,
            userCount: Number(result.userCount) || 0,
            verifiedCount: Number(result.verifiedCount) || 0,
            recentUsers: Array.isArray(result.recentUsers) ? result.recentUsers : [],
          });
        }
      } catch (error) {
        console.error("Platform metrics sync failure:", error);
        if (active) setLoadError(error instanceof Error ? error.message : "Platform metrics could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user]);

  const platformMetrics = [
    { title: "REAL Client Balances", value: metrics.totalBalance, icon: DollarSign, color: "text-[#248F29]", isCurrency: true },
    { title: "DEMO Practice Balances", value: metrics.totalDemoBalance, icon: Activity, color: "text-[#788596]", isCurrency: true },
    { title: "Total Entities", value: metrics.userCount, icon: Users, color: "text-[#172B45]", isCurrency: false },
    { title: "KYC Verified", value: metrics.verifiedCount, icon: ShieldAlert, color: "text-[#172B45]", isCurrency: false },
    { title: "Node Status", value: "Not measured", icon: Activity, color: "text-[#788596]", isCurrency: false }
  ];

  return (
    <AuthedLayout 
      title="Oversight Node" 
      subtitle="Institutional governance and platform-wide monitoring"
    >
      <div className="space-y-6">
        {loadError && <div role="alert" className="rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] px-4 py-3 text-xs text-[#DC2626]">Admin metrics unavailable: {loadError}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {platformMetrics.map((m, idx) => (
            <Card key={idx} className="bg-white border-[#DDE8DF] p-5 flex flex-col justify-between">
              <div className="flex flex-row items-center justify-between mb-2">
                <span className="text-xs text-[#788596] font-medium">{m.title}</span>
                <m.icon className="w-4 h-4 text-[#788596]" />
              </div>
              <div>
                <span className={`text-xl font-mono font-bold ${m.color}`}>
                  {loading ? "..." : (m.isCurrency === false ? m.value : `$${formatNumber(m.value as number, { minimumFractionDigits: 2 })}`)}
                </span>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex justify-between items-center px-1">
              <h3 className="text-sm font-semibold text-[#172B45]">Latest registration feed</h3>
              <Link href="/admin/users" className="text-xs font-semibold text-[#248F29] flex items-center group hover:underline">
                User management <ArrowRight className="ml-1 w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
            <Card className="bg-white border-[#DDE8DF] overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7FBF8] border-b border-[#DDE8DF]">
                    <th className="p-3.5 text-xs font-semibold text-[#788596]">Entity</th>
                    <th className="p-3.5 text-xs font-semibold text-[#788596]">Domain</th>
                    <th className="p-3.5 text-xs font-semibold text-[#788596] text-right">REAL (USD)</th>
                    <th className="p-3.5 text-xs font-semibold text-[#788596] text-right">DEMO (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EFE8] text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="p-12 text-center text-[#788596]">
                         <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#35B83A]" />
                         <span className="text-xs font-medium">Synchronizing ledger...</span>
                      </td>
                    </tr>
                  ) : metrics.recentUsers.length === 0 ? (
                    <tr><td colSpan={4} className="p-12 text-center text-[#788596] text-sm">No platform entities discovered.</td></tr>
                  ) : metrics.recentUsers.map((user: any) => (
                    <tr key={user.id} className="hover:bg-[#F7FBF8] transition-colors">
                      <td className="p-3.5">
                        <span className="font-semibold block text-[#172B45]">{user.full_name || "Unnamed Entity"}</span>
                        <span className="text-[11px] text-[#788596] font-mono">{user.id.slice(0, 8).toUpperCase()}</span>
                      </td>
                      <td className="p-3.5 text-[#788596] text-xs font-medium">{user.country || "Global"}</td>
                      <td className="p-3.5 text-right font-mono font-semibold text-[#248F29]">${formatNumber(user.balance || 0, { minimumFractionDigits: 2 })}</td>
                      <td className="p-3.5 text-right font-mono text-[#788596]">${formatNumber(user.demoBalance || 0, { minimumFractionDigits: 2 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#172B45] px-1">Infrastructure capacity</h3>
            <Card className="bg-white border-[#DDE8DF] p-10 flex flex-col items-center justify-center text-center space-y-5">
              <div className="w-12 h-12 rounded-xl bg-[#F0F8F2] flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-[#35B83A]" />
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#788596]">Real-time latency</span>
                <p className="text-sm font-semibold text-[#172B45] leading-relaxed max-w-xs">
                  No server-side infrastructure probe is configured. Node health is not currently measured.
                </p>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#F0F8F2] relative overflow-hidden">
                <div className="absolute inset-y-0 left-0 bg-[#788596] w-0"></div>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#788596]"></div>
                <span className="text-xs font-medium text-[#788596]">Infrastructure health: Not measured</span>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AuthedLayout>
  );
}