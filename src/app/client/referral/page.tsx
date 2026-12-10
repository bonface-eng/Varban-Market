"use client";

import { useEffect, useState } from "react";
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
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { cn } from "@/app/lib/utils";
import { clientCopy as c } from "@/app/lib/client-copy";

export default function ReferralPortal() {
  const { user } = useUser();
    const { t, formatDate, locale } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [referralLink, setReferralLink] = useState("");
  const [referredUsers, setReferredUsers] = useState<any[]>([]);
  const [referralsLoading, setReferralsLoading] = useState(true);
  const [referralError, setReferralError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadReferralData = async () => {
      setReferralsLoading(true);
      setReferralError("");
      try {
        const identityResponse = await authFetch(user, "/api/account/identity", { method: "POST" });
        const identity = await identityResponse.json();
        if (!identityResponse.ok) throw new Error(identity.error || "Could not load your referral link.");
        const listResponse = await authFetch(user, "/api/referrals");
        const list = await listResponse.json();
        if (!listResponse.ok) throw new Error(list.error || "Could not load referral activity.");
        if (!active) return;
        setReferralLink(identity.referralUrl || "");
        setReferredUsers(Array.isArray(list.referrals) ? list.referrals : []);
      } catch (error: any) {
        if (active) setReferralError(error?.message || "Referral information is temporarily unavailable.");
      } finally {
        if (active) setReferralsLoading(false);
      }
    };
    void loadReferralData();
    return () => { active = false; };
  }, [user]);

  const copyToClipboard = async () => {
    if (!referralLink) return;
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setReferralError("Unable to copy automatically. Select and copy the link instead.");
    }
  };

  const metrics = [
    { label: t('referral.totalNetwork'), value: referredUsers?.length || 0, icon: Users, color: "text-[#F36B0B]" },
    { label: t('referral.activeTraders'), value: referredUsers?.filter(u => u.isActive).length || 0, icon: TrendingUp, color: "text-[#F36B0B]" },
    { label: t('referral.pendingPayout'), value: "$0.00", icon: DollarSign, color: "text-[#777477]" },
    { label: t('referral.partnerLevel'), value: "Standard", icon: Trophy, color: "text-[#F59E0B]" }
  ];

  return (
    <AuthedLayout
      title={t('referral.portalTitle')}
      subtitle={t('referral.portalSubtitle')}
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <Card className="bg-white text-[#191719] p-6 md:p-8 relative overflow-hidden border-[#E7E3E0]">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F8F4EF] px-3 py-1 text-xs font-semibold text-[#D95800] mb-3">
              <Gift className="w-3.5 h-3.5 text-[#F36B0B]" />
              <span>{m(locale, "referralGrowth")}</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-2 text-[#191719]">
              {t('referral.bannerTitle')}
            </h2>
            <p className="text-sm text-[#777477] leading-relaxed mb-6">
              {t('referral.bannerDesc')}
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="w-full sm:w-auto flex-grow rounded-lg bg-[#F8F4EF] border border-[#E7E3E0] px-3.5 py-2 flex items-center justify-between group">
                <code className="text-xs font-mono text-[#191719] truncate mr-3">{referralLink || (referralsLoading ? "Preparing your personal link…" : "Referral link unavailable")}</code>
                <button
                  onClick={copyToClipboard}
                  className="rounded-md p-1.5 hover:bg-[#E7E3E0] transition-colors shrink-0"
                >
                  {copied ? <Check className="w-4 h-4 text-[#F36B0B]" /> : <Copy className="w-4 h-4 text-[#777477]" />}
                </button>
              </div>
              <button
                onClick={copyToClipboard}
                className="w-full sm:w-auto btn-institutional-primary h-10 px-5"
              >
                {copied ? c(locale, "copiedLink") : c(locale, "copyInvite")}
              </button>
            </div>
            {referralError && <p role="alert" className="mt-3 text-xs text-[#DC2626]">{referralError}</p>}
          </div>
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {metrics.map((m, idx) => (
            <Card key={idx} className="bg-white border-[#E7E3E0] p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#777477]">{m.label}</span>
                <m.icon className={cn("w-4 h-4", m.color)} />
              </div>
              <div className="text-xl font-bold text-[#191719] tabular-nums">
                {referralsLoading ? "..." : m.value}
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-[#191719] px-1">{m(locale, "referralList")}</h3>
            <Card className="bg-white border-[#E7E3E0] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7FBF8] border-b border-[#E7E3E0]">
                      <th className="px-4 py-3 text-[11px] font-semibold text-[#777477]">{m(locale, "referralMember")}</th>
                      <th className="px-4 py-3 text-[11px] font-semibold text-[#777477]">{m(locale, "enrollmentDate")}</th>
                      <th className="px-4 py-3 text-[11px] font-semibold text-[#777477] text-right">{m(locale, "activityStatus")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7EFE8] text-xs">
                    {referralsLoading ? (
                      <tr><td colSpan={3} className="p-8 text-center text-[#777477]">{m(locale, "loadingNetwork")}</td></tr>
                    ) : referredUsers?.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-12 text-center">
                          <Users className="w-8 h-8 text-[#E7E3E0] mx-auto mb-2.5" />
                          <p className="text-xs font-semibold text-[#191719]">{m(locale, "noNetworkMembers")}</p>
                          <p className="text-xs text-[#777477] mt-1">{m(locale, "shareReferralLink")}</p>
                        </td>
                      </tr>
                    ) : referredUsers?.map((ref: any) => (
                      <tr key={ref.id} className="hover:bg-[#F7FBF8]">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-[#F8F4EF] flex items-center justify-center font-semibold text-xs text-[#D95800]">
                              {ref.fullName?.charAt(0) || "U"}
                            </div>
                            <div>
                              <span className="font-semibold block text-[#191719]">{ref.fullName || "Unnamed Entity"}</span>
                              <span className="text-[11px] text-[#777477] font-mono">{ref.id.slice(0, 10).toUpperCase()}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[#777477]">
                          {ref.createdAt ? formatDate(new Date(ref.createdAt)) : "---"}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className={cn(
                            "rounded-full px-2.5 py-0.5 border text-[10px] font-semibold",
                            ref.verificationStatus === 'Verified' ? "border-[#B9E5BC] bg-[#F8F4EF] text-[#D95800]" : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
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

          <div className="space-y-5">
            <Card className="bg-white border-[#E7E3E0] p-5">
              <h3 className="text-sm font-semibold text-[#191719] border-b border-[#E7EFE8] pb-3 mb-4">
                {t('referral.howItWorks')}
              </h3>
              <div className="space-y-5">
                {[
                  { step: "01", title: t('referral.step1Title'), text: t('referral.step1Desc') },
                  { step: "02", title: t('referral.step2Title'), text: t('referral.step2Desc') },
                  { step: "03", title: t('referral.step3Title'), text: t('referral.step3Desc') }
                ].map((s, idx) => (
                  <div key={idx} className="flex gap-3.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F8F4EF] text-[11px] font-bold text-[#D95800]">{s.step}</span>
                    <div>
                      <h4 className="text-xs font-semibold text-[#191719] mb-0.5">{s.title}</h4>
                      <p className="text-xs text-[#777477] leading-relaxed">{s.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="bg-white border-[#E7E3E0] p-5 text-center">
              <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8F4EF] text-[#F36B0B]">
                <Gift className="w-5 h-5" />
              </span>
              <h4 className="text-sm font-semibold text-[#191719] mb-1.5">{t('referral.rewardsActive')}</h4>
              <p className="text-xs text-[#777477] leading-relaxed">
                {t('referral.rewardsPolicy')}
              </p>
              <Link href="/help" className="inline-flex items-center text-xs font-semibold text-[#D95800] mt-3 hover:underline">
                View Policy Details <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </Card>
          </div>
        </div>
      </div>
    </AuthedLayout>
  );
}
