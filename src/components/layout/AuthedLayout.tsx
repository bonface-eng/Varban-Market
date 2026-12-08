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
import { Menu, Clock as ClockIcon } from "lucide-react";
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
import WorkspacePageTutorial from "@/components/shared/WorkspacePageTutorial";
import NotificationCenter from "@/components/notifications/NotificationCenter";

export default function AuthedLayout({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle?: string }) {
  const { user } = useUser();
  const db = useFirestore();
  const { formatNumber, locale, setLocale, t } = useTranslation();
  const pathname = usePathname();
  
  const { profile, profileLoading, mode: accountMode, setMode: setAccountMode, demoBalance, balance } = useAccountMode();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDesktopSidebarExpanded, setIsDesktopSidebarExpanded] = useState(false);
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

  return (
    <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-white text-[#0A0A0A]">
      <DeviceSessionTracker user={user} />
      {!isAdminPath && <MobilePermissionAudit />}
      
      <header className="h-16 border-b border-[#E4E4E4] bg-white flex items-center justify-between px-4 md:px-6 shrink-0 z-[200] shadow-sm relative">
        <div className="flex items-center space-x-4">
          <button
            type="button"
            aria-label={t("workspace.menu.openNavigation")}
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-1.5 lg:hidden"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/client/dashboard" className="flex items-center gap-4">
            <Image src="/assets/logo2.png" alt="Varban Markets" width={95} height={22} className="w-auto h-5 object-contain" priority />
            <div className="h-6 w-px bg-[#E4E4E4] hidden md:block"></div>
          </Link>
          <div className="hidden md:block">
            <h1 className="text-[10px] font-bold uppercase tracking-widest">{title}</h1>
            {subtitle && <p className="text-[8px] text-[#6B7280] uppercase tracking-wider">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-4">
          <div className="hidden lg:flex items-center bg-[#F7F7F5] border border-[#E4E4E4] p-1.5 px-4 space-x-4 rounded-xl">
            <div className="relative flex items-center justify-center min-w-[100px]">
              <ClockIcon className="w-3.5 h-3.5 text-[#0055FF] mr-2" />
              <div className="relative flex items-center justify-center">
                <span className="text-sm font-mono font-bold text-[#0A0A0A] tracking-tighter mr-1">{currentTime}</span>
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
                  className="min-w-[112px] rounded-md border border-[#E4E7EC] bg-white px-2 py-1 text-[10px] font-semibold text-[#344054]"
                >
                  <option value="UTC-8">UTC -08:00 (PT)</option>
                  <option value="UTC-5">UTC -05:00 (ET)</option>
                  <option value="UTC+0">UTC +00:00 (GMT)</option>
                  <option value="UTC+1">UTC +01:00 (CET)</option>
                  <option value="UTC+8">UTC +08:00 (HKT)</option>
                </AppSelect>
              </div>
            </div>

            <div className="w-px h-4 bg-[#E4E4E4]"></div>

            <div className="relative flex items-center justify-center min-w-[70px]">
              <div className="w-4 h-3 overflow-hidden rounded-sm mr-2 shrink-0 border border-black/5">
                <img 
                  src={`https://flagcdn.io/w40/${LANGUAGE_FLAGS[locale]}.png`} 
                  alt={locale}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="relative flex items-center justify-center">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] mr-1">
                  {LANGUAGE_INITIALS[locale]}
                </span>
                <AppSelect 
                  value={locale}
                  aria-label={t("workspace.menu.selectLanguage")}
                  onChange={(e) => setLocale(e.target.value as LocaleCode)}
                  className="w-[92px] border-0 bg-transparent px-1 py-1 text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]"
                >
                  {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </AppSelect>
              </div>
            </div>
          </div>

          <div className="flex flex-col text-right">
            <span className="text-[8px] font-bold text-[#6B7280] uppercase">{accountMode === "REAL" ? t("workspace.menu.live") : t("workspace.menu.demo")}</span>
            <span className={cn("text-[11px] font-mono font-bold", accountMode === 'REAL' ? "text-[#16835B]" : "text-[#0055FF]")}>
              ${formatNumber(balance, { minimumFractionDigits: 2 })}
            </span>
          </div>

          {user && <NotificationCenter />}
          <button 
            data-profile-trigger
            aria-label="Account menu"
            onClick={() => setIsProfileDropdownOpen(v => !v)}
            className="h-10 w-10 rounded-full border-2 border-white bg-[#0B2A52] text-white flex items-center justify-center font-bold text-xs shadow-[0_0_0_1px_#D7E2F0] overflow-hidden"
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

      <div className="flex min-h-0 flex-1 overflow-hidden relative">
        {!isAIWorkspace && (
          <>
            <div className="hidden lg:block w-16 shrink-0" aria-hidden="true" />
            <div
              onMouseEnter={() => setIsDesktopSidebarExpanded(true)}
              onMouseLeave={() => setIsDesktopSidebarExpanded(false)}
              onFocusCapture={() => setIsDesktopSidebarExpanded(true)}
              onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setIsDesktopSidebarExpanded(false);
                }
              }}
              className={cn(
                "absolute inset-y-0 left-0 z-[300] hidden lg:block h-full overflow-hidden border-r border-[#E4E4E4] bg-white shadow-none transition-[width,box-shadow] duration-300 ease-out",
                isDesktopSidebarExpanded
                  ? "w-64 shadow-[12px_0_32px_rgba(10,10,10,0.12)]"
                  : "w-16"
              )}
            >
              {isAdminPath ? (
                <AdminSidebar expanded={isDesktopSidebarExpanded} className="h-full w-full" />
              ) : (
                <AuthedSidebar expanded={isDesktopSidebarExpanded} className="h-full w-full" />
              )}
            </div>
          </>
        )}

        <main ref={workspaceScrollRef} data-workspace-scroll className={cn("min-h-0 min-w-0 flex-1 bg-[#F7F7F5]", isAIWorkspace ? "overflow-hidden p-0" : "workspace-page-scroll overflow-x-hidden overflow-y-auto overscroll-y-contain touch-pan-y p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-8")}>
          <div data-workspace-content className={isAIWorkspace ? "h-full min-h-0 w-full max-w-none" : "mx-auto min-h-full w-full max-w-7xl"}>
            {children}
          </div>
          {!isAdminPath && pathname?.startsWith("/client/") && <WorkspacePageTutorial pathname={pathname} />}
        </main>
      </div>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[400] lg:hidden">
          <div className="absolute inset-0 bg-[#0A0A0A]/60 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className="absolute left-0 top-0 bottom-0 w-[280px] bg-white animate-in slide-in-from-left duration-300">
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
