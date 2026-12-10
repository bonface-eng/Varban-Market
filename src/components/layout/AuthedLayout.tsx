'use client';

/**
 * @fileOverview Institutional Workspace Layout.
 * Provides the core shell for authenticated users.
 * Optimized: Security redirects are now centralized in ClientAuthGuard.
 */

import { useAccountMode } from "@/app/lib/use-account-mode";
import AuthedSidebar from "./AuthedSidebar";
import AdminSidebar from "./AdminSidebar";
import ProfileDropdown from "./ProfileDropdown";
import AccountModeSelector from "./AccountModeSelector";
import MobileBottomNav from "./MobileBottomNav";
import ProfileAvatar from "@/components/layout/ProfileAvatar";
import LoadingOverlay from "@/components/shared/LoadingOverlay";
import { Menu } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useUser } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { usePathname } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { cn } from "@/app/lib/utils";
import MobilePermissionAudit from "@/components/layout/MobilePermissionAudit";
import DeviceSessionTracker from "@/components/layout/DeviceSessionTracker";
import NotificationCenter from "@/components/notifications/NotificationCenter";
import ThemeToggle from "@/components/ui/theme-toggle";

export default function AuthedLayout({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle?: string }) {
  const { user } = useUser();
  const { t } = useTranslation();
  const pathname = usePathname();

  const {
    profile,
    profileLoading,
    profileError,
    currency,
    mode: accountMode,
    setMode: setAccountMode,
    demoAccountNumber,
    demoBalance,
    realBalance,
    balance,
  } = useAccountMode();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [isSidebarFocused, setIsSidebarFocused] = useState(false);
  const isSidebarExpanded = isSidebarHovered || isSidebarFocused;

  const workspaceScrollRef = useRef<HTMLElement | null>(null);
  const isAdminPath = pathname?.startsWith('/admin');
  const isAIWorkspace = pathname === '/client/ai';

  // Authenticated workspace pages share one predictable vertical scroll owner.
  // Reset it on route changes so the next page never opens at a stale offset.
  useEffect(() => {
    setIsMobileMenuOpen(false);
    if (!isAIWorkspace) {
      workspaceScrollRef.current?.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname, isAIWorkspace]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileMenuOpen]);

  if (profileLoading) return <LoadingOverlay />;

  const rawAccountId = accountMode === "DEMO" && demoAccountNumber
    ? demoAccountNumber
    : String(profile?.accountId || profile?.account?.id || (user?.uid ? `VM${user.uid.slice(0, 8).toUpperCase()}` : "")).trim();
  const shortAccountId = rawAccountId.length > 14 ? rawAccountId.slice(0, 14).toUpperCase() : rawAccountId;

  return (
    <div className="relative flex h-[100dvh] min-h-0 overflow-hidden bg-white text-[#191719] dark:bg-[#0B121B] dark:text-[#EDF4F0]">
      <DeviceSessionTracker user={user} />
      {!isAdminPath && <MobilePermissionAudit />}

      {!isAIWorkspace && (
        <>
          <div
            className={cn(
              "hidden shrink-0 transition-[width] duration-200 ease-out lg:block",
              isSidebarExpanded ? "w-64" : "w-[68px]"
            )}
            aria-hidden="true"
          />
          <div
            onMouseEnter={() => setIsSidebarHovered(true)}
            onMouseLeave={() => setIsSidebarHovered(false)}
            onFocusCapture={() => setIsSidebarFocused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setIsSidebarFocused(false);
              }
            }}
            className={cn(
              "group/sidebar absolute inset-y-0 left-0 z-[300] hidden h-full overflow-hidden border-r border-[#E7E3E0] bg-white transition-[width] duration-200 ease-out dark:border-[#1E3044] dark:bg-[#101B28] lg:block",
              isSidebarExpanded ? "w-64 shadow-sm" : "w-[68px]"
            )}
          >
            {isAdminPath ? (
              <AdminSidebar expanded={isSidebarExpanded} className="h-full w-full" />
            ) : (
              <AuthedSidebar expanded={isSidebarExpanded} className="h-full w-full" />
            )}
          </div>
        </>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-[200] flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[#E7E3E0] bg-white px-3 shadow-none dark:border-[#1E3044] dark:bg-[#101B28] sm:px-5 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            {/* Top-left Menu button on mobile & tablet */}
            <button
              type="button"
              aria-label={t("workspace.menu.openNavigation")}
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E7E3E0] bg-white text-[#191719] transition hover:bg-[#F8F4EF] dark:border-[#1E3044] dark:bg-[#101B28] dark:text-[#EDF4F0] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link href="/client/dashboard" className={cn("hidden shrink-0 items-center gap-3 md:flex", !isAIWorkspace && "lg:hidden")}>
              <Image src="/assets/sgm-icon.svg" alt="Skydale Global Markets" width={26} height={26} className="h-[26px] w-[26px] object-contain" priority />
              <span className="hidden h-5 w-px bg-[#E7E3E0] sm:block" aria-hidden="true" />
            </Link>

            <div className="hidden min-w-0 md:block">
              <h1 className="truncate text-base font-semibold tracking-tight text-[#191719] sm:text-[17px]">{title}</h1>
            </div>

            {/* Mobile (< md): Account Selector + Balance beside top-left menu button */}
            <div className="min-w-0 flex-1 md:hidden">
              <AccountModeSelector
                mode={accountMode}
                currency={currency}
                balance={balance}
                realBalance={realBalance}
                demoBalance={demoBalance}
                loading={profileLoading}
                error={profileError}
                shortAccountId={shortAccountId}
                onSelectMode={setAccountMode}
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden md:block">
              <AccountModeSelector
                mode={accountMode}
                currency={currency}
                balance={balance}
                realBalance={realBalance}
                demoBalance={demoBalance}
                loading={profileLoading}
                error={profileError}
                shortAccountId={shortAccountId}
                onSelectMode={setAccountMode}
              />
            </div>

            {user && <NotificationCenter />}
            <ThemeToggle variant="icon" className="h-9 w-9" />
            <button
              data-profile-trigger
              aria-label="Account menu"
              onClick={() => setIsProfileDropdownOpen(v => !v)}
              className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#F36B0B] text-xs font-semibold text-white shadow-none transition hover:bg-[#D95800] hover:ring-2 hover:ring-[#F36B0B]/25"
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

        <main ref={workspaceScrollRef} data-workspace-scroll className={cn("min-h-0 min-w-0 flex-1 bg-[#F8F4EF]", isAIWorkspace ? "overflow-hidden p-0" : "workspace-page-scroll overflow-x-hidden overflow-y-auto overscroll-y-contain touch-pan-y p-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:p-5 sm:pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:p-6 lg:pb-7")}>
          <div data-workspace-content className={isAIWorkspace ? "h-full min-h-0 w-full max-w-none" : "mx-auto min-h-full w-full max-w-7xl"}>
            <h1 className="sr-only md:hidden">{title}</h1>
            {children}
          </div>
        </main>
      </div>

      {!isAIWorkspace && <MobileBottomNav />}

      {isMobileMenuOpen && (
        <div role="dialog" aria-modal="true" aria-label="Workspace navigation" className="fixed inset-0 z-[400] lg:hidden">
          <div className="absolute inset-0 bg-[#191719]/45 backdrop-blur-xs" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[min(85vw,288px)] border-r border-[#E7E3E0] bg-white shadow-2xl animate-in slide-in-from-left duration-200 dark:border-[#1E3044] dark:bg-[#101B28]">
            {isAdminPath ? (
              <AdminSidebar isMobile onLinkClick={() => setIsMobileMenuOpen(false)} onClose={() => setIsMobileMenuOpen(false)} />
            ) : (
              <AuthedSidebar isMobile onLinkClick={() => setIsMobileMenuOpen(false)} onClose={() => setIsMobileMenuOpen(false)} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
