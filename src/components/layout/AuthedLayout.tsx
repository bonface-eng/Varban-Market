'use client';

import AppSelect from '@/components/ui/app-select';

/**
 * @fileOverview Institutional Workspace Layout.
 * Provides the core shell for authenticated users.
 * Optimized: Security redirects are now centralized in ClientAuthGuard.
 */

import { useAccountMode } from "@/app/lib/use-account-mode";
import AuthedSidebar from "./AuthedSidebar";
import AdminSidebar from "./AdminSidebar";
import ProfileDropdown from "./ProfileDropdown";
import ProfileAvatar from "@/components/layout/ProfileAvatar";
import LoadingOverlay from "@/components/shared/LoadingOverlay";
import { Menu, Clock as ClockIcon, ChevronDown, ArrowDownToLine } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useUser, useFirestore } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { usePathname } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { cn } from "@/app/lib/utils";
import { LANGUAGE_LABELS, LocaleCode, LANGUAGE_INITIALS, LANGUAGE_FLAGS } from "@/app/lib/i18n-dictionary";
import MobilePermissionAudit from "@/components/layout/MobilePermissionAudit";
import DeviceSessionTracker from "@/components/layout/DeviceSessionTracker";
import NotificationCenter from "@/components/notifications/NotificationCenter";

export default function AuthedLayout({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle?: string }) {
  const { user } = useUser();
  const db = useFirestore();
  const { formatNumber, locale, setLocale, t } = useTranslation();
  const pathname = usePathname();

  const { profile, profileLoading, mode: accountMode, setMode: setAccountMode, demoBalance, balance } = useAccountMode();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);

  const [currentTime, setCurrentTime] = useState("");
  const workspaceScrollRef = useRef<HTMLElement | null>(null);
  const isAdminPath = pathname?.startsWith('/admin');
  const isAIWorkspace = pathname === '/client/ai';

  // Authenticated workspace pages share one predictable vertical scroll owner.
  // Reset it on route changes so the next page never opens at a stale offset.
  useEffect(() => {
    if (!isAIWorkspace) {
      workspaceScrollRef.current?.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname, isAIWorkspace]);

  const activeTimezone = profile?.preferences?.timezone || "UTC+0";

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      let offset = 0;
      if (activeTimezone === "UTC-8") offset = -8;
      else if (activeTimezone === "UTC-5") offset = -5;
      else if (activeTimezone === "UTC+1") offset = 1;
      else if (activeTimezone === "UTC+8") offset = 8;

      const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
      const nd = new Date(utc + (3600000 * offset));
      setCurrentTime(nd.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [activeTimezone]);

  if (profileLoading) return <LoadingOverlay />;

  const rawAccountId = String(profile?.accountId || profile?.account?.id || (user?.uid ? `VM${user.uid.slice(0, 8).toUpperCase()}` : "")).trim();
  const shortAccountId = rawAccountId.length > 12 ? rawAccountId.slice(0, 12).toUpperCase() : rawAccountId;

  return (
    <div className="relative flex h-[100dvh] min-h-0 overflow-hidden bg-white text-[#172B45]">
      <DeviceSessionTracker user={user} />
      {!isAdminPath && <MobilePermissionAudit />}

      {!isAIWorkspace && (
        <>
          <div className="hidden w-60 shrink-0 lg:block" aria-hidden="true" />
          <div
            className="absolute inset-y-0 left-0 z-[300] hidden h-full w-60 overflow-hidden border-r border-[#DDE8DF] bg-white lg:block"
          >
            {isAdminPath ? (
              <AdminSidebar expanded className="h-full w-full" />
            ) : (
              <AuthedSidebar expanded className="h-full w-full" />
            )}
          </div>
        </>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-[200] flex h-16 shrink-0 items-center justify-between border-b border-[#DDE8DF] bg-white px-3 shadow-none sm:px-5 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label={t("workspace.menu.openNavigation")}
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-[#263445] transition hover:bg-[#F0F8F2] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/client/dashboard" className={cn("flex shrink-0 items-center gap-3", !isAIWorkspace && "lg:hidden")}>
              <Image src="/assets/logo2.png" alt="Varban Markets" width={96} height={22} className="h-5 w-auto object-contain" priority />
              <span className="hidden h-5 w-px bg-[#DDE8DF] sm:block" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-[#172B45] sm:text-[17px]">{title}</h1>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4">
            <div className="hidden xl:flex items-center rounded-xl border border-[#DDE8DF] bg-[#F7FBF8] px-3 py-1 space-x-3">
              <div className="flex items-center gap-1.5">
                <ClockIcon className="h-3.5 w-3.5 text-[#35B83A]" />
                <span className="font-mono text-xs font-semibold text-[#172B45] tabular-nums">{currentTime}</span>
                <AppSelect
                  value={activeTimezone}
                  onChange={async (e) => {
                    if (user && db) {
                      const { doc, setDoc } = await import('firebase/firestore');
                      await setDoc(doc(db, "users", user.uid), {
                        preferences: { timezone: e.target.value }
                      }, { merge: true });
                    }
                  }}
                  className="min-h-7 w-auto min-w-[96px] rounded-md border border-[#DDE8DF] bg-white px-2 py-0.5 text-[11px] font-medium text-[#263445]"
                >
                  <option value="UTC-8">UTC -08:00 (PT)</option>
                  <option value="UTC-5">UTC -05:00 (ET)</option>
                  <option value="UTC+0">UTC +00:00 (GMT)</option>
                  <option value="UTC+1">UTC +01:00 (CET)</option>
                  <option value="UTC+8">UTC +08:00 (HKT)</option>
                </AppSelect>
              </div>

              <div className="h-4 w-px bg-[#DDE8DF]" />

              <div className="flex items-center gap-1.5">
                <div className="h-3 w-4 shrink-0 overflow-hidden rounded-xs border border-black/10">
                  <img
                    src={`https://flagcdn.com/w40/${LANGUAGE_FLAGS[locale]}.png`}
                    alt={locale}
                    className="h-full w-full object-cover"
                  />
                </div>
                <AppSelect
                  value={locale}
                  aria-label={t("workspace.menu.selectLanguage")}
                  onChange={(e) => setLocale(e.target.value as LocaleCode)}
                  className="min-h-7 w-[86px] border-0 bg-transparent px-1 py-0.5 text-[11px] font-semibold text-[#172B45]"
                >
                  {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </AppSelect>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsProfileDropdownOpen(v => !v)}
              aria-label={`${t("workspace.menu.accountContext")}: ${accountMode === "REAL" ? t("workspace.menu.live") : t("workspace.menu.demo")}, $${formatNumber(balance, { minimumFractionDigits: 2 })}. ${t("workspace.menu.accountMenu")}`}
              aria-expanded={isProfileDropdownOpen}
              className="flex min-w-0 items-center gap-2.5 rounded-xl border border-[#DDE8DF] bg-white px-2.5 py-1.5 text-left transition hover:border-[#B9E2BD] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] sm:gap-3 sm:px-3.5"
            >
              <span className="hidden h-7 items-center justify-center rounded-md bg-[#F0F8F2] px-2 text-[10px] font-semibold text-[#64748B] sm:flex">USD</span>
              <span className="min-w-0">
                <span className="block truncate text-[11px] font-medium leading-tight text-[#788596]">
                  {accountMode === "REAL" ? t("workspace.menu.live") : t("workspace.menu.demo")}
                  {shortAccountId ? ` · ${shortAccountId}` : ""}
                </span>
                <span className="mt-0.5 block truncate text-[13px] font-bold leading-tight text-[#172B45] tabular-nums">
                  ${formatNumber(balance, { minimumFractionDigits: 2 })}
                </span>
              </span>
              <ChevronDown aria-hidden="true" className="hidden h-3.5 w-3.5 shrink-0 text-[#788596] sm:block" />
            </button>

            <Link
              href="/client/wallet?tab=deposit"
              className="hidden h-10 items-center justify-center gap-1.5 rounded-lg bg-[#35B83A] px-4 text-xs font-semibold text-white transition hover:bg-[#2CA331] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] focus-visible:ring-offset-2 sm:inline-flex"
            >
              <ArrowDownToLine aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{t("nav.deposit")}</span>
            </Link>

            {user && <NotificationCenter />}
            <button
              data-profile-trigger
              aria-label="Account menu"
              onClick={() => setIsProfileDropdownOpen(v => !v)}
              className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#35B83A] text-xs font-semibold text-white shadow-none transition hover:bg-[#2CA331] hover:ring-2 hover:ring-[#35B83A]/25"
            >
              <ProfileAvatar user={user} profile={profile} className="h-full w-full rounded-full object-cover" />
            </button>

            <ProfileDropdown
              user={user}
              profile={profile}
              accountMode={accountMode}
              demoBalance={demoBalance}
              isOpen={isProfileDropdownOpen}
              onClose={() => setIsProfileDropdownOpen(false)}
              onSelectMode={setAccountMode}
            />
          </div>
        </header>

        <main ref={workspaceScrollRef} data-workspace-scroll className={cn("min-h-0 min-w-0 flex-1 bg-[#F0F8F2]", isAIWorkspace ? "overflow-hidden p-0" : "workspace-page-scroll overflow-x-hidden overflow-y-auto overscroll-y-contain touch-pan-y p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-6 xl:p-7")}>
          <div data-workspace-content className={isAIWorkspace ? "h-full min-h-0 w-full max-w-none" : "mx-auto min-h-full w-full max-w-7xl"}>
            {children}
          </div>
        </main>
      </div>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[400] lg:hidden">
          <div className="absolute inset-0 bg-[#172B45]/50 backdrop-blur-[2px]" onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className="absolute left-0 top-0 bottom-0 w-[272px] border-r border-[#DDE8DF] bg-white animate-in slide-in-from-left duration-200">
            {isAdminPath ? (
              <AdminSidebar isMobile onLinkClick={() => setIsMobileMenuOpen(false)} />
            ) : (
              <AuthedSidebar isMobile onLinkClick={() => setIsMobileMenuOpen(false)} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
