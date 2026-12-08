'use client';

import AppSelect from '@/components/ui/app-select';

/**
 * @fileOverview Universal Profile Dropdown Component.
 * Handles Firebase SignOut and features a new Switch for mode selection.
 */

import { useEffect, useRef, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { 
  Wallet, 
  Check, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Shield, 
  Settings, 
  LogOut, 
  ChevronRight,
  Activity,
  Globe
} from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { clientCopy as c } from "@/app/lib/client-copy";
import { cn } from "@/app/lib/utils";
import { initializeFirebase } from "@/firebase";
import { Switch } from "@/components/ui/switch";
import { LANGUAGE_LABELS, LocaleCode } from "@/app/lib/i18n-dictionary";

interface ProfileDropdownProps {
  user: any;
  profile: any;
  accountMode: 'REAL' | 'DEMO';
  demoBalance: number;
  isOpen: boolean;
  onClose: () => void;
  onSelectMode: (mode: 'REAL' | 'DEMO') => void;
  onSignOut?: () => void;
  /** Render in normal flow (inside a drawer) instead of floating under the header. */
  inline?: boolean;
}

const SUPER_ADMIN_EMAILS = ['macos8388@gmail.com', 'gmaina424@gmail.com', 'sokkosasa@gmail.com', 'bonfacewana3072@gmail.com'];

export default function ProfileDropdown({
  user,
  profile,
  accountMode,
  demoBalance,
  isOpen,
  onClose,
  onSelectMode,
  onSignOut,
  inline = false
}: ProfileDropdownProps) {
  const router = useRouter();
  const { formatNumber, t, locale, setLocale } = useTranslation();
  const copy = (key: string) => m(locale, key);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [privateProfilePhoto, setPrivateProfilePhoto] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    const photoUrl = profile?.profile?.photoUrl;
    if (typeof photoUrl !== "string" || !photoUrl.startsWith("/api/storage/profile-image") || typeof user?.getIdToken !== "function") {
      setPrivateProfilePhoto(null);
      return;
    }
    void (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch(photoUrl, {
          headers: { Authorization: "Bearer " + token },
          cache: "no-store",
        });
        if (!response.ok) return;
        const blob = await response.blob();
        if (!blob.type.startsWith("image/") || cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPrivateProfilePhoto(objectUrl);
      } catch (error) {
        console.warn("Could not load private profile photo:", error);
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [profile?.profile?.photoUrl, user]);

  const realBalance = profile?.balance || 0;
  const activeBalance = accountMode === "REAL" ? realBalance : demoBalance;
  const displayName = profile?.profile?.fullName || user?.displayName || user?.email?.split("@")[0] || "";
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase() || "VM";


  const isAdmin = useMemo(() => {
    if (!user?.email) return false;
    return SUPER_ADMIN_EMAILS.includes(user.email.toLowerCase()) || String(profile?.status?.role || '').trim().toLowerCase() === 'admin';
  }, [user, profile]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      // The avatar button toggles the menu itself; don't close here or the click would reopen it.
      if (target?.closest?.('[data-profile-trigger]')) return;
      if (dropdownRef.current && !dropdownRef.current.contains(target as Node)) {
        onClose();
      }
    };
    if (isOpen && !inline) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose, inline]);

  const handleLogout = async () => {
    try {
      // Revoke the browser PIN cookie before ending an administrator session.
      if (isAdmin && user?.getIdToken) {
        try {
          await fetch("/api/admin/pin", {
            method: "DELETE",
            headers: { Authorization: `Bearer ${await user.getIdToken()}` },
            credentials: "same-origin",
            cache: "no-store",
          });
        } catch (error) {
          console.warn("Could not clear the admin PIN session cookie:", error);
        }
      }
      if (onSignOut) onSignOut();
      else await initializeFirebase().auth.signOut();
    } catch (e) {
      console.error("Sign out failed:", e);
    } finally {
      onClose();
      router.replace('/');
    }
  };

  if (!isOpen) return null;

  return (
    <div className={cn("fixed inset-0 z-[700] bg-[#071426]/45 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-[2px] md:inset-auto md:right-2 md:top-[68px] md:w-auto md:bg-transparent md:pt-0 md:pb-0 md:backdrop-blur-0", inline && "static inset-auto z-auto bg-transparent p-0 backdrop-blur-0")} onClick={onClose}>
      <div ref={dropdownRef} onClick={(event) => event.stopPropagation()} className={cn("absolute right-0 top-0 flex h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-[min(88vw,390px)] max-h-full flex-col overflow-hidden border-l border-[#DCE4EF] bg-white text-[#0A0A0A] shadow-2xl animate-in slide-in-from-right duration-200 md:static md:h-auto md:max-h-[calc(100dvh-80px)] md:w-[min(23rem,calc(100vw-1rem))] md:rounded-2xl md:border md:shadow-2xl", inline && "relative h-auto max-h-none w-full border shadow-none")}>
      <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-white px-5 py-4"><Image src="/assets/logo2.png" alt="Varban Markets" width={136} height={30} className="h-7 w-auto object-contain" priority /><button type="button" onClick={onClose} aria-label="Close account menu" className="flex h-10 w-10 items-center justify-center rounded-full text-[#475467] hover:bg-[#F2F4F7]"><span aria-hidden="true">×</span></button></div>
      <div className="bg-white p-5 border-b border-[#E4E4E4] flex items-center justify-between">
        <div className="flex items-center space-x-4 overflow-hidden">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#E4E7EC] bg-[#F2F4F7] text-sm font-bold text-[#344054]">
            {privateProfilePhoto || (profile?.profile?.photoUrl?.startsWith("/api/storage/profile-image") ? null : profile?.profile?.photoUrl) || user?.photoURL ? <img src={privateProfilePhoto || (profile?.profile?.photoUrl?.startsWith("/api/storage/profile-image") ? undefined : profile?.profile?.photoUrl) || user?.photoURL} alt="Account profile" referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover" /> : <span className="flex h-full w-full items-center justify-center">{initials || "VM"}</span>}
          </div>
          <div className="overflow-hidden">
            <span className="text-xs font-bold text-[#0A0A0A] block truncate uppercase tracking-tight">
              {displayName || null}
            </span>
            <span className="text-[9px] text-[#6B7280] block truncate font-mono mt-0.5">
              {user?.email || null}
            </span>
          </div>
        </div>

        <div className={cn(
          "px-2 py-1 text-[8px] font-bold uppercase tracking-widest border shrink-0 ml-2",
          accountMode === 'REAL' 
            ? "bg-[#16835B]/10 text-[#16835B] border-[#16835B]" 
            : "bg-[#0055FF]/10 text-[#0055FF] border-[#0055FF]"
        )}>
          {accountMode === 'REAL' ? t('workspace.menu.live') : t('workspace.menu.demo')}
        </div>
      </div>

      <div className="p-5 bg-white border-b border-[#E4E4E4] space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#6B7280] flex items-center gap-2">
            <Activity className="w-3 h-3" /> {t("workspace.menu.accountContext")}
          </span>
        </div>

        {/* INSTITUTIONAL MODE SWITCH */}
        <div className="p-4 bg-[#F7F7F5] border border-[#E4E4E4] flex items-center justify-between rounded-xl">
          <div className="space-y-0.5">
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-tight",
              accountMode === 'REAL' ? "text-[#16835B]" : "text-[#0055FF]"
            )}>
              {accountMode === 'REAL' ? copy('realEnvironment') : copy('practiceMode')}
            </span>
            <p className="text-[8px] text-[#6B7280] uppercase font-bold">
              {accountMode === 'REAL' ? copy('toggleToDemo') : copy('toggleToReal')}
            </p>
          </div>
          <Switch 
            checked={accountMode === 'REAL'} 
            onCheckedChange={(checked) => onSelectMode(checked ? 'REAL' : 'DEMO')} 
          />
        </div>

        <div className="flex justify-between items-center px-1">
          <span className="text-[9px] font-bold uppercase text-[#6B7280]">{t("wallet.liquidBalance")}</span>
          <span className={cn("text-xs font-mono font-bold", accountMode === 'REAL' ? "text-[#16835B]" : "text-[#0055FF]")}>
            ${formatNumber(activeBalance, { minimumFractionDigits: 2 })}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <Link
            href="/client/wallet?tab=deposit"
            onClick={onClose}
            className="py-3 px-3 bg-[#0055FF] text-white text-[9px] font-bold uppercase tracking-[0.2em] flex items-center justify-center space-x-2 hover:bg-[#0044CC] transition-all shadow-md group rounded-xl"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-[#16835B] group-hover:text-white transition-colors" />
            <span>{t("nav.deposit")}</span>
          </Link>
          <Link
            href="/client/wallet?tab=withdraw"
            onClick={onClose}
            className="py-3 px-3 bg-white border border-[#E4E4E4] text-[#0A0A0A] text-[9px] font-bold uppercase tracking-[0.2em] flex items-center justify-center space-x-2 hover:bg-[#F7F7F5] shadow-sm group rounded-xl"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-[#0055FF] transition-colors" />
            <span>{t("nav.withdraw")}</span>
          </Link>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 space-y-1">
        {isAdmin && (
          <div className="mx-2 mb-2 border-b border-[#E4EAF2] pb-2">
          <p className="px-2 pb-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8492A6]">{t("nav.admin")}</p>
          <Link
            href="/admin"
            onClick={onClose}
            className="w-full px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#0055FF] hover:bg-[#0055FF]/5 transition-all flex items-center justify-between group rounded-xl"
          >
            <span className="flex items-center gap-3">
              <Shield className="w-4 h-4 text-[#0055FF]" /> {t("workspace.menu.adminOversight")}
            </span>
            <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>
          </div>
        )}
        
        <Link
          href="/client/account"
          onClick={onClose}
          className="w-full px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A] hover:bg-[#F7F7F5] transition-all flex items-center justify-between group rounded-xl"
        >
          <span className="flex items-center gap-3">
            <Settings className="w-4 h-4 text-[#6B7280]" /> {t("workspace.menu.workspaceSettings")}
          </span>
          <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
        </Link>

        <div className="mx-2 my-2 rounded-xl border border-[#E4E4E4] bg-[#F7F7F5] px-4 py-3">
          <label htmlFor="profile-language" className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#6B7280]">
            <Globe className="h-3.5 w-3.5 text-[#0055FF]" />
            {c(locale, "language")}
          </label>
          <AppSelect
            id="profile-language"
            value={locale}
            onChange={(event) => setLocale(event.target.value as LocaleCode)}
            className="min-h-11 w-full rounded-lg border border-[#E4E4E4] bg-white px-3 py-2.5 text-base font-semibold text-[#0A0A0A] outline-none focus:border-[#0055FF] focus:ring-2 focus:ring-[#0055FF]/15"
            aria-label={t("workspace.menu.selectLanguage")}
          >
            {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </AppSelect>
        </div>

        <button
          onClick={handleLogout}
          className="w-full px-4 py-3.5 text-left text-[10px] font-bold uppercase tracking-widest text-[#C43D3D] hover:bg-[#C43D3D]/5 transition-all flex items-center justify-between group border-t border-[#F7F7F5] mt-1 rounded-xl"
        >
          <span className="flex items-center gap-3">
            <LogOut className="w-4 h-4" /> {t("workspace.menu.endSession")}
          </span>
          <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      </div>
      </div>
    </div>
  );
}
