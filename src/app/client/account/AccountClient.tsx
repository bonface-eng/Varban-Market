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
import ModalDialog from "@/components/ui/modal-dialog";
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
  const normalizedTab = rawTab === "verification" ? "kyc" : rawTab;
  const validTabs: AccountTab[] = ["profile", "kyc", "security", "alerts", "display", "trading", "privacy", "permissions"];
  const activeModalTab: AccountTab | null = normalizedTab && validTabs.includes(normalizedTab as AccountTab) ? (normalizedTab as AccountTab) : null;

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
    router.push(`?${params.toString()}`, { scroll: false });
  };

  const closeTabModal = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("tab");
    const nextQuery = params.toString();
    router.replace(nextQuery ? `/client/account?${nextQuery}` : "/client/account", { scroll: false });
  };

  const selectedTabMeta = activeModalTab ? tabs.find(t => t.id === activeModalTab) : null;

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
        <section aria-label={tx("Account identity")} className="overflow-hidden rounded-xl border border-[#DDE8DF] bg-white">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#35B83A] text-lg font-semibold text-white shadow-[0_0_0_1px_#DDE8DF] sm:h-22 sm:w-22">
              <ProfileAvatar user={user} profile={profile} className="h-full w-full object-cover" alt={tx("Account profile picture")} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="max-w-full truncate text-xl font-bold tracking-tight text-[#172B45] sm:text-2xl">{displayName}</h2>
                {isVerified ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B9E5BC] bg-[#E7F7E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#248F29]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#35B83A]" /> {tx("Profile verified")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                    <AlertCircle className="h-3.5 w-3.5 text-[#F59E0B]" /> {tx("Verification required")}
                  </span>
                )}
                {isProfileComplete && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDE8DF] bg-[#F0F8F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#263445]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#35B83A]" /> {tx("Profile complete")}
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-sm text-[#788596]">@{username}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#788596]">
                <span className="font-medium text-[#263445]">{tx("Account ID")}</span>
                <span className="inline-flex max-w-full items-center gap-2 font-mono text-[11px] text-[#263445]">
                  <span className="max-w-[230px] truncate sm:max-w-[360px]">{accountId}</span>
                  <button type="button" onClick={copyAccountId} aria-label={tx("Copy account ID")} className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#DDE8DF] text-[#788596] hover:bg-[#F0F8F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]">
                    {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-[#35B83A]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  {copied && <span className="text-[11px] font-medium text-[#248F29]" role="status">{tx("Copied")}</span>}
                </span>
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:min-w-[176px]">
              <button type="button" onClick={() => selectTab("profile")} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#35B83A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2CA331] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]">
                <PencilLine className="h-4 w-4" /> {tx("Edit profile")}
              </button>
              {!isVerified && (
                <button type="button" onClick={() => selectTab("kyc")} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DDE8DF] bg-white px-4 text-xs font-semibold text-[#172B45] transition-colors hover:bg-[#F0F8F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]">
                  <ShieldCheck className="h-4 w-4 text-[#35B83A]" /> {tx("Complete verification")}
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 border-t border-[#E7EFE8] bg-[#F7FBF8] sm:grid-cols-3">
            <div className="px-5 py-3 sm:px-6">
              <p className="text-[11px] font-medium text-[#788596]">{tx("Email address")}</p>
              <p className="mt-0.5 truncate text-xs font-semibold text-[#263445]">{user?.email || "—"}</p>
            </div>
            <div className="border-t border-[#E7EFE8] px-5 py-3 sm:border-l sm:border-t-0 sm:px-6">
              <p className="text-[11px] font-medium text-[#788596]">{tx("Profile status")}</p>
              <p className="mt-0.5 text-xs font-semibold text-[#263445]">{isProfileComplete ? tx("Complete") : tx("Needs attention")}</p>
            </div>
            <div className="border-t border-[#E7EFE8] px-5 py-3 sm:border-l sm:border-t-0 sm:px-6">
              <p className="text-[11px] font-medium text-[#788596]">{tx("Identity verification")}</p>
              <p className={cn("mt-0.5 text-xs font-semibold", isVerified ? "text-[#248F29]" : "text-[#B45309]")}>{verificationStatus}</p>
            </div>
          </div>
        </section>

        <section aria-label={tx("Account navigation")} className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#172B45]">{tx("Account settings")}</h3>
            <p className="mt-0.5 text-xs text-[#788596]">{tx("Manage your identity, security and workspace preferences.")}</p>
          </div>
          {groups.map(group => (
            <div key={group} className="overflow-hidden rounded-xl border border-[#DDE8DF] bg-white">
              <h4 className="border-b border-[#E7EFE8] bg-[#F7FBF8] px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#788596]">{group}</h4>
              <div className="divide-y divide-[#E7EFE8]">
                {tabs.filter(tab => tab.group === group).map(tab => (
                  <button key={tab.id} type="button" onClick={() => selectTab(tab.id)}
                    className={cn("flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#35B83A]",
                      activeModalTab === tab.id ? "bg-[#E7F7E8]/60" : "bg-white")}>
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border", activeModalTab === tab.id ? "border-[#B9E5BC] bg-white text-[#35B83A]" : "border-[#E7EFE8] bg-[#F7FBF8] text-[#64748B]")}>
                      <tab.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-xs font-semibold", activeModalTab === tab.id ? "text-[#248F29]" : "text-[#172B45]")}>{tab.label}</span>
                      <span className="mt-0.5 block text-[11px] leading-4 text-[#788596]">{tab.description}</span>
                    </span>
                    <ChevronRight className={cn("h-4 w-4 shrink-0", activeModalTab === tab.id ? "text-[#35B83A]" : "text-[#788596]")} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <ModalDialog
          open={Boolean(activeModalTab)}
          onClose={closeTabModal}
          eyebrow={selectedTabMeta?.group || tx("Account settings")}
          title={selectedTabMeta?.label || tx("Account settings")}
          subtitle={selectedTabMeta?.description}
          maxWidthClass="max-w-3xl"
        >
          {activeModalTab === "profile" && <ProfileTab />}
          {activeModalTab === "kyc" && <KycTab />}
          {activeModalTab === "security" && <SecurityTab />}
          {activeModalTab === "alerts" && <AlertsTab />}
          {activeModalTab === "display" && <DisplayTab />}
          {activeModalTab === "trading" && <TradingPreferencesTab />}
          {activeModalTab === "privacy" && <PrivacyPreferencesTab />}
          {activeModalTab === "permissions" && <PermissionsTab />}
        </ModalDialog>
      </div>
    </AuthedLayout>
  );
}
