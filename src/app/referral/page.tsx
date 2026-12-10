"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import {
  Users,
  Copy,
  Check,
  TrendingUp,
  DollarSign,
  Trophy,
  ArrowRight,
  Gift
} from "lucide-react";
import { useUser, useDoc, useFirestore, useCollection } from "@/firebase";
import { collection, query, where, orderBy } from "firebase/firestore";
import { useTranslation } from "@/app/lib/i18n-context";
import { cn } from "@/app/lib/utils";
export default function ReferralPortal() {
  const { user } = useUser();
  const db = useFirestore();
  const { t, formatNumber, formatDate } = useTranslation();
  const [copied, setCopied] = useState(false);

  const { data: profile } = useDoc<any>(db, user ? `users/${user.uid}` : null);

  const referralsQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(
      collection(db, "users"),
      where("referredBy", "==", user.uid),
      orderBy("createdAt", "desc")
    );
  }, [db, user]);

  const { data: referredUsers, loading: referralsLoading } = useCollection<any>(referralsQuery);

  const referralCode = profile?.referralCode || "---";
  const referralLink = `https://varbanmarkets.com/register?ref=${referralCode}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const metrics = [
    { label: t('referral.totalNetwork'), value: referredUsers?.length || 0, icon: Users, color: "text-[#D95800]" },
    { label: t('referral.activeTraders'), value: referredUsers?.filter(u => (u.balance || 0) > 1000).length || 0, icon: TrendingUp, color: "text-[#D95800]" },
    { label: t('referral.pendingPayout'), value: "$0.00", icon: DollarSign, color: "text-[#777477]" },
    { label: t('referral.partnerLevel'), value: "Standard", icon: Trophy, color: "text-[#B45309]" }
  ];

  return (
    <AuthedLayout
      title={t('referral.portalTitle')}
      subtitle={t('referral.portalSubtitle')}
    >


      <div className="max-w-5xl mx-auto space-y-6">

        <Card className="bg-white text-[#191719] p-7 md:p-10 relative overflow-hidden border-[#E7E3E0]">
          <div className="relative z-10 max-w-2xl">
            <div className="flex items-center gap-2 text-[#D95800] mb-3">
              <Gift className="w-5 h-5 text-[#F36B0B]" />
              <span className="text-xs font-semibold uppercase tracking-[0.14em]">Partner Program</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight mb-3 text-[#191719]">
              {t('referral.bannerTitle')}
            </h1>
            <p className="text-sm text-[#777477] leading-relaxed mb-6">
              {t('referral.bannerDesc')}
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="w-full sm:w-auto flex-grow rounded-lg bg-[#F7FBF8] border border-[#E7E3E0] px-3 py-2 flex items-center justify-between group">
                <code className="text-xs font-mono text-[#191719] truncate mr-4">{referralLink}</code>
                <button
                  onClick={copyToClipboard}
                  className="p-1.5 rounded-md hover:bg-[#F8F4EF] transition-colors shrink-0"
                >
                  {copied ? <Check className="w-4 h-4 text-[#F36B0B]" /> : <Copy className="w-4 h-4 text-[#777477]" />}
                </button>
              </div>
              <button
                onClick={copyToClipboard}
                className="w-full sm:w-auto rounded-lg bg-[#F36B0B] hover:bg-[#D95800] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                {copied ? "Link Copied" : "Copy Invitation Link"}
              </button>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {metrics.map((m, idx) => (
            <Card key={idx} className="bg-white border-[#E7E3E0] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[9px] font-bold text-[#777477] uppercase tracking-widest">{m.label}</span>
                <m.icon className={cn("w-3.5 h-3.5", m.color)} />
              </div>
              <div className="text-xl font-mono font-bold text-[#191719]">
                {referralsLoading ? "..." : m.value}
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider px-1">Network Enrollment Ledger</h3>
            <Card className="bg-white border-[#E7E3E0] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8F4EF] border-b border-[#E7E3E0]">
                      <th className="p-4 text-[9px] font-bold text-[#777477] uppercase">Entity Profile</th>
                      <th className="p-4 text-[9px] font-bold text-[#777477] uppercase">Enrollment Date</th>
                      <th className="p-4 text-[9px] font-bold text-[#777477] uppercase text-right">Activity Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E3E0] text-xs">
                    {referralsLoading ? (
                      <tr><td colSpan={3} className="p-8 text-center text-[#777477] font-mono italic">Synchronizing Network Data...</td></tr>
                    ) : referredUsers?.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-12 text-center">
                          <Users className="w-8 h-8 text-[#E7E3E0] mx-auto mb-3" />
                          <p className="text-[10px] font-bold uppercase tracking-widest text-[#777477]">No network members discovered.</p>
                          <p className="text-[9px] text-[#777477] mt-1">Start by sharing your unique referral link.</p>
                        </td>
                      </tr>
                    ) : referredUsers?.map((ref: any) => (
                      <tr key={ref.id} className="hover:bg-[#F8F4EF]">
                        <td className="p-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-[#F8F4EF] border border-[#E7E3E0] flex items-center justify-center font-bold text-[10px] text-[#F36B0B]">
                              {ref.fullName?.charAt(0) || "U"}
                            </div>
                            <div>
                              <span className="font-bold block text-[#191719]">{ref.fullName || "Unnamed Entity"}</span>
                              <span className="text-[9px] text-[#777477] font-mono">{ref.id.slice(0, 10).toUpperCase()}</span>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-[#777477] font-mono">
                          {ref.createdAt ? formatDate(new Date(ref.createdAt)) : "---"}
                        </td>
                        <td className="p-4 text-right">
                          <span className={cn(
                            "px-2 py-0.5 border text-[9px] font-bold uppercase",
                            ref.verificationStatus === 'Verified' ? "border-[#F36B0B] text-[#F36B0B]" : "border-[#C9A227] text-[#C9A227]"
                          )}>
                            {ref.verificationStatus || t('common.pending')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="bg-white border-[#E7E3E0] p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2 mb-4">
                {t('referral.howItWorks')}
              </h3>
              <div className="space-y-6">
                {[
                  { step: "01", title: t('referral.step1Title'), text: t('referral.step1Desc') },
                  { step: "02", title: t('referral.step2Title'), text: t('referral.step2Desc') },
                  { step: "03", title: t('referral.step3Title'), text: t('referral.step3Desc') }
                ].map((s, idx) => (
                  <div key={idx} className="flex gap-4">
                    <span className="text-xs font-mono font-bold text-[#F36B0B]">{s.step}</span>
                    <div>
                      <h4 className="text-[10px] font-bold uppercase text-[#191719] mb-1">{s.title}</h4>
                      <p className="text-[10px] text-[#777477] leading-relaxed">{s.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="bg-[#F8F4EF] border-[#E7E3E0] p-6 text-center">
              <Gift className="w-8 h-8 text-[#F36B0B] mx-auto mb-3 opacity-20" />
              <h4 className="text-xs font-bold uppercase text-[#191719] mb-2">{t('referral.rewardsActive')}</h4>
              <p className="text-[10px] text-[#777477] leading-relaxed">
                {t('referral.rewardsPolicy')}
              </p>
              <Link href="/help" className="inline-flex items-center text-[9px] font-bold text-[#F36B0B] uppercase tracking-widest mt-4 hover:underline">
                View Policy Details <ArrowRight className="w-3 h-3 ml-1" />
              </Link>
            </Card>
          </div>
        </div>
      </div>
    </AuthedLayout>
  );
}
