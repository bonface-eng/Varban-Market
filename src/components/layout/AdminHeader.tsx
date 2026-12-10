'use client';

import { ShieldAlert, User, LogOut, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useUser } from "@/firebase";
import { useState, useRef, useEffect } from "react";
import { useTranslation } from "@/app/lib/i18n-context";
interface AdminHeaderProps {
  title: string;
  subtitle?: string;
}

export default function AdminHeader({ title, subtitle }: AdminHeaderProps) {
  const { user } = useUser();
  const { t } = useTranslation();
  const router = useRouter();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="relative h-16 border-b border-[#E7E3E0] bg-white flex items-center justify-between px-4 md:px-6 shrink-0 z-[150]">
      <div className="flex items-center space-x-4">
        <Link href="/admin" className="flex items-center space-x-2.5">
          <Image src="/assets/sgm-logo.svg" alt="Skydale Global Market" width={96} height={22} style={{ height: 'auto' }} className="w-auto object-contain" priority />
          <span className="rounded-full bg-[#F8F4EF] px-2.5 py-0.5 text-[10px] font-semibold text-[#D95800]">
            {t("workspace.sections.administration")}
          </span>
        </Link>

        <div className="h-5 w-px bg-[#E7E3E0] hidden md:block"></div>

        <div className="hidden md:block">
          <h1 className="text-sm font-semibold text-[#191719] flex items-center space-x-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-[#F36B0B]" />
            <span>{title}</span>
          </h1>
          {subtitle && <p className="text-xs text-[#777477] mt-0.5">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center space-x-3 sm:space-x-4">
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            aria-label={t("workspace.menu.accountMenu")} className="flex items-center space-x-2.5 group focus:outline-none"
          >
            <div className="text-right hidden md:block">
              <span className="text-xs font-semibold text-[#191719] block max-w-[160px] truncate">
                {user?.email}
              </span>
              <span className="text-[11px] text-[#777477] block">
                {t("workspace.menu.rootAuthority")}
              </span>
            </div>
            <div className="w-9 h-9 rounded-full bg-[#F36B0B] flex items-center justify-center text-white transition-colors group-hover:bg-[#D95800]">
              <User className="w-4 h-4" />
            </div>
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-52 rounded-xl bg-white border border-[#E7E3E0] shadow-lg z-[200] p-1.5 flex flex-col">
              <div className="px-3 py-2 border-b border-[#E7EFE8] md:hidden">
                <p className="text-xs font-semibold text-[#191719] truncate">{user?.email}</p>
                <p className="text-[11px] text-[#777477]">{t('workspace.menu.authority')}</p>
              </div>
              <Link
                href="/dashboard"
                className="rounded-lg px-3 py-2 text-xs font-medium text-[#191719] hover:bg-[#F8F4EF] hover:text-[#D95800] flex items-center space-x-2"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>{t('workspace.menu.traderWorkspace')}</span>
              </Link>
              <button
                onClick={() => router.push('/')}
                className="rounded-lg px-3 py-2 text-left text-xs font-medium text-[#DC2626] hover:bg-[#FDF2F3] flex items-center space-x-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('workspace.menu.exitTerminal')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
