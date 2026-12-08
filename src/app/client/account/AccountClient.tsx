"use client";

import { useRouter, useSearchParams } from "next/navigation";
import AuthedLayout from "@/components/layout/AuthedLayout";
import ProfileAvatar from "@/components/layout/ProfileAvatar";
import { User, ShieldCheck, Lock, Bell, Settings, SlidersHorizontal, Cookie, KeyRound, ChevronRight, CheckCircle2, AlertCircle, PencilLine, Copy } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useTranslation } from "@/app/lib/i18n-context";
import { clientCopy as c } from "@/app/lib/client-copy";
import ProfileTab from "@/components/account/ProfileTab";
import KycTab from "@/components/account/KycTab";
import SecurityTab from "@/components/account/SecurityTab";
import AlertsTab from "@/components/account/AlertsTab";
import DisplayTab from "@/components/account/DisplayTab";
import TradingPreferencesTab from "@/components/account/TradingPreferencesTab";
import PrivacyPreferencesTab from "@/components/account/PrivacyPreferencesTab";
import PermissionsTab from "@/components/account/PermissionsTab";
import { clientPageText } from "@/app/lib/client-page-translations";
import { useUser, useDoc, useFirestore } from "@/firebase";
import { useState } from "react";

type AccountTab = "profile" | "kyc" | "security" | "alerts" | "display" | "trading" | "privacy" | "permissions";

export default function AccountClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { locale } = useTranslation();
  const tx = (text: string) => clientPageText(locale, text);
  const { user } = useUser();
  const db = useFirestore();
  const { data: profile } = useDoc<any>(db, user ? `users/${user.uid}` : null);
  const [copied, setCopied] = useState(false);
  const rawTab = searchParams.get("tab");
  const activeTab: AccountTab = rawTab === "verification" ? "kyc" : (["profile", "kyc", "security", "alerts", "display", "trading", "privacy", "permissions"].includes(rawTab || "") ? rawTab as AccountTab : "profile");

  const tabs = [
    { id: "profile", label: c(locale, "tabProfile"), description: tx("Your personal and contact details"), icon: User, group: tx("Personal") },
    { id: "kyc", label: c(locale, "tabKyc"), description: tx("Identity checks and submitted documents"), icon: ShieldCheck, group: tx("Personal") },
    { id: "security", label: c(locale, "tabSecurity"), description: tx("Password, authenticator MFA and devices"), icon: Lock, group: tx("Security") },
    { id: "alerts", label: c(locale, "tabAlerts"), description: tx("Choose the account updates you receive"), icon: Bell, group: tx("Preferences") },
    { id: "display", label: c(locale, "tabDisplay"), description: tx("Language, currency and time zone"), icon: Settings, group: tx("Preferences") },
    { id: "trading", label: tx("Trading"), description: tx("Default order settings"), icon: SlidersHorizontal, group: tx("Preferences") },
    { id: "privacy", label: tx("Privacy"), description: tx("Privacy and data choices"), icon: Cookie, group: tx("Security") },
    { id: "permissions", label: tx("Permissions"), description: tx("Device access and browser permissions"), icon: KeyRound, group: tx("Security") },
  ] as const;

  const selectTab = (tab: AccountTab) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const displayName = profile?.profile?.fullName
    || [profile?.profile?.firstName, profile?.profile?.lastName].filter(Boolean).join(" ")
    || user?.displayName
    || user?.email?.split("@")[0]
    || tx("Account holder");
  const username = profile?.profile?.username || profile?.username || user?.email?.split("@")[0] || "—";
  const accountId = profile?.accountId || profile?.account?.id || user?.uid || "—";
  const verificationStatus = String(profile?.status?.verificationStatus || "Not Verified");
  const isVerified = verificationStatus.toLowerCase() === "verified";
  const isProfileComplete = profile?.profile?.profileCompleted === true;

  const copyAccountId = async () => {
    if (!accountId || accountId === "—" || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(String(accountId));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const groups = [...new Set(tabs.map(tab => tab.group))];

  return (
    <AuthedLayout title={c(locale, "clientAccountTitle")} subtitle={c(locale, "clientAccountSubtitle")}>
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        <section aria-label={tx("Account identity")} className="overflow-hidden border border-[#E1E5EA] bg-white shadow-sm">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-7">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#EEF2F6] shadow-[0_0_0_1px_#D0D5DD] sm:h-24 sm:w-24">
              <ProfileAvatar user={user} profile={profile} className="h-full w-full object-cover" alt={tx("Account profile picture")} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="max-w-full truncate text-xl font-semibold tracking-tight text-[#101828] sm:text-2xl">{displayName}</h2>
                {isVerified ? (
                  <span className="inline-flex items-center gap-1.5 border border-[#B7E4CC] bg-[#ECFDF3] px-2.5 py-1 text-[10px] font-semibold text-[#067647]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {tx("Profile verified")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 border border-[#F2D6A0] bg-[#FFFAEB] px-2.5 py-1 text-[10px] font-semibold text-[#93370D]">
                    <AlertCircle className="h-3.5 w-3.5" /> {tx("Verification required")}
                  </span>
                )}
                {isProfileComplete && (
                  <span className="inline-flex items-center gap-1.5 border border-[#D0D5DD] bg-[#F9FAFB] px-2.5 py-1 text-[10px] font-semibold text-[#344054]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {tx("Profile complete")}
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-sm text-[#667085]">@{username}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#667085]">
                <span className="font-medium text-[#475467]">{tx("Account ID")}</span>
                <span className="inline-flex max-w-full items-center gap-2 font-mono text-[11px] text-[#344054]">
                  <span className="max-w-[230px] truncate sm:max-w-[360px]">{accountId}</span>
                  <button type="button" onClick={copyAccountId} aria-label={tx("Copy account ID")} className="inline-flex h-7 w-7 items-center justify-center border border-[#E4E7EC] text-[#667085] hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF]">
                    {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-[#067647]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  {copied && <span className="text-[10px] text-[#067647]" role="status">{tx("Copied")}</span>}
                </span>
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:min-w-[176px]">
              <button type="button" onClick={() => selectTab("profile")} className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#102A43] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#183B5B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF]">
                <PencilLine className="h-4 w-4" /> {tx("Edit profile")}
              </button>
              {!isVerified && (
                <button type="button" onClick={() => selectTab("kyc")} className="inline-flex min-h-11 items-center justify-center gap-2 border border-[#D0D5DD] bg-white px-4 text-xs font-semibold text-[#344054] transition-colors hover:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155EEF]">
                  <ShieldCheck className="h-4 w-4" /> {tx("Complete verification")}
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 border-t border-[#EAECF0] bg-[#F9FAFB] sm:grid-cols-3">
            <div className="px-5 py-3 sm:px-7">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#98A2B3]">{tx("Email address")}</p>
              <p className="mt-1 truncate text-xs font-medium text-[#344054]">{user?.email || "—"}</p>
            </div>
            <div className="border-t border-[#EAECF0] px-5 py-3 sm:border-l sm:border-t-0 sm:px-7">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#98A2B3]">{tx("Profile status")}</p>
              <p className="mt-1 text-xs font-medium text-[#344054]">{isProfileComplete ? tx("Complete") : tx("Needs attention")}</p>
            </div>
            <div className="border-t border-[#EAECF0] px-5 py-3 sm:border-l sm:border-t-0 sm:px-7">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#98A2B3]">{tx("Identity verification")}</p>
              <p className={cn("mt-1 text-xs font-semibold", isVerified ? "text-[#067647]" : "text-[#B54708]")}>{verificationStatus}</p>
            </div>
          </div>
        </section>

        <section aria-label={tx("Account navigation")} className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#101828]">{tx("Account settings")}</h3>
            <p className="mt-1 text-xs text-[#667085]">{tx("Manage your identity, security and workspace preferences.")}</p>
          </div>
          {groups.map(group => (
            <div key={group} className="overflow-hidden border border-[#E4E7EC] bg-white">
              <h4 className="border-b border-[#EAECF0] bg-[#F9FAFB] px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#667085]">{group}</h4>
              <div className="divide-y divide-[#EAECF0]">
                {tabs.filter(tab => tab.group === group).map(tab => (
                  <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => selectTab(tab.id)}
                    className={cn("flex min-h-[68px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#155EEF]",
                      activeTab === tab.id ? "bg-[#F2F6FC]" : "bg-white")}>
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center border", activeTab === tab.id ? "border-[#B2CCFF] bg-white text-[#175CD3]" : "border-[#EAECF0] bg-[#F9FAFB] text-[#667085]")}>
                      <tab.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-xs font-semibold", activeTab === tab.id ? "text-[#1849A9]" : "text-[#344054]")}>{tab.label}</span>
                      <span className="mt-1 block text-[11px] leading-4 text-[#98A2B3]">{tab.description}</span>
                    </span>
                    <ChevronRight className={cn("h-4 w-4 shrink-0", activeTab === tab.id ? "text-[#175CD3]" : "text-[#98A2B3]")} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <div className="min-h-[360px] animate-in fade-in duration-200">
          {activeTab === "profile" && <ProfileTab />}
          {activeTab === "kyc" && <KycTab />}
          {activeTab === "security" && <SecurityTab />}
          {activeTab === "alerts" && <AlertsTab />}
          {activeTab === "display" && <DisplayTab />}
          {activeTab === "trading" && <TradingPreferencesTab />}
          {activeTab === "privacy" && <PrivacyPreferencesTab />}
          {activeTab === "permissions" && <PermissionsTab />}
        </div>
      </div>
    </AuthedLayout>
  );
}
