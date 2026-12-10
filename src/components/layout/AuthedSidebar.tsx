"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Monitor, Globe, Briefcase, Target,
  FileText, Clock, Star, Wallet, User, ShieldAlert,
  Share2, Newspaper, HelpCircle, Cpu,
  BarChart4, Calendar, Layers, RefreshCcw,
  Server, X
} from "lucide-react";
import DerivedMarketsIcon from "@/components/icons/DerivedMarketsIcon";
import { cn } from "@/app/lib/utils";
import { useTranslation } from "@/app/lib/i18n-context";
import { useUser, useDoc, useFirestore } from "@/firebase";
import { useMemo } from "react";

interface AuthedSidebarProps {
  onLinkClick?: () => void;
  className?: string;
  isMobile?: boolean;
  expanded?: boolean;
  onClose?: () => void;
}

const SUPER_ADMIN_EMAILS = ['macos8388@gmail.com', 'gmaina424@gmail.com', 'sokkosasa@gmail.com', 'bonfacewana3072@gmail.com'];

export default function AuthedSidebar({ onLinkClick, className, isMobile = false, expanded = false, onClose }: AuthedSidebarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user } = useUser();
  const db = useFirestore();
  const { data: profile } = useDoc<any>(db, user ? `users/${user.uid}` : null);

  const isAdmin = useMemo(() => {
    if (!user?.email) return false;
    const email = user.email.toLowerCase();
    return SUPER_ADMIN_EMAILS.includes(email) || String(profile?.status?.role || '').trim().toLowerCase() === 'admin';
  }, [user, profile]);

  const verificationStatus = String(profile?.status?.verificationStatus || "Not Verified").trim();
  const isVerified = verificationStatus.toLowerCase() === "verified";
  const isPending = verificationStatus.toLowerCase().includes("pending");

  const sections = [
    {
      title: t('workspace.sections.overview'),
      items: [
        { label: t('nav.dashboard'), href: "/client/dashboard", icon: LayoutDashboard, description: t('workspace.dashboardDesc') },
        { label: t('workspace.client.wallet'), href: "/client/wallet", icon: Wallet, description: t('workspace.walletDesc') },
        { label: t('nav.news'), href: "/client/news", icon: Newspaper, description: t('workspace.newsDesc') },
        { label: t('workspace.client.calendar'), href: "/client/calendar", icon: Calendar, description: t('workspace.calendarDesc') },
      ]
    },
    {
      title: t('workspace.sections.trade'),
      items: [
        { label: t('workspace.client.exchange'), href: "/client/exchange", icon: RefreshCcw, description: t('workspace.exchangeDesc') },
        { label: t('workspace.client.terminal'), href: "/client/terminal", icon: Monitor, description: t('workspace.terminalDesc') },
        { label: t('workspace.client.derived'), href: "/client/derived-terminal", icon: DerivedMarketsIcon, description: t('workspace.derivedDesc') },
        { label: t('nav.bots'), href: "/client/automations", icon: Cpu, description: t('workspace.botsDesc') },
        { label: t('workspace.client.vps'), href: "/client/vps", icon: Server, description: t('workspace.vpsDesc') },
        { label: t('workspace.client.positions'), href: "/client/positions", icon: Target, description: t('workspace.positionsDesc') },
        { label: t('workspace.client.orders'), href: "/client/orders", icon: FileText, description: t('workspace.ordersDesc') },
        { label: t('nav.portfolio'), href: "/client/portfolio", icon: Briefcase, description: t('workspace.portfolioDesc') },
        { label: t('nav.history'), href: "/client/history", icon: Clock, description: t('workspace.historyDesc') },
        { label: t('nav.watchlist'), href: "/client/watchlist", icon: Star, description: t('workspace.watchlistDesc') },
      ]
    },
    {
      title: t('workspace.sections.analysis'),
      items: [
        { label: t('workspace.client.markets'), href: "/client/markets", icon: Globe, description: t('workspace.marketsDesc') },
        { label: t('workspace.client.heatmaps'), href: "/client/markets/heatmaps", icon: Layers, description: t('workspace.heatmapsDesc') },
        { label: t('workspace.client.screener'), href: "/client/markets/screener", icon: BarChart4, description: t('workspace.screenerDesc') },
      ]
    },
    {
      title: t('workspace.sections.account'),
      items: [
        { label: t('workspace.client.accountHub'), href: "/client/account", icon: User, description: t('workspace.accountHubDesc'), showAlertDot: !isVerified },
        { label: t('workspace.client.referral'), href: "/client/referral", icon: Share2, description: t('workspace.referralDesc') },
      ]
    }
  ];

  if (isAdmin) {
    sections.push({
      title: t("workspace.administration"),
      items: [
        { label: t("workspace.oversight"), href: "/admin", icon: ShieldAlert, description: t("workspace.oversightDesc") },
      ]
    });
  }

  const showFullChrome = isMobile || expanded;

  const renderItem = (item: any) => {
    const isActive = pathname === item.href || (item.href !== '/client/dashboard' && item.href !== '/client/markets' && pathname?.startsWith(item.href));

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onLinkClick}
        title={item.description}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          showFullChrome
            ? "mx-2.5 flex items-center rounded-lg px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap group/item"
            : "mx-1.5 flex items-center justify-center rounded-lg px-0 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap group/item group-hover/sidebar:mx-2.5 group-hover/sidebar:justify-start group-hover/sidebar:px-3 group-focus-within/sidebar:mx-2.5 group-focus-within/sidebar:justify-start group-focus-within/sidebar:px-3",
          isActive
            ? "bg-[#F8F4EF] text-[#D95800] font-semibold"
            : "text-[#191719] hover:bg-[#F2FAF3] hover:text-[#191719]"
        )}
      >
        <item.icon className={cn("h-4 w-4 shrink-0 transition-colors", isActive ? "text-[#F36B0B]" : "text-[#64748B] group-hover/item:text-[#191719]")} />
        <div className={cn(
          "min-w-0 flex-1 items-center justify-between overflow-hidden whitespace-nowrap",
          isMobile
            ? "ml-3 flex"
            : cn(
                "transition-[max-width,opacity,margin] duration-200",
                expanded
                  ? "ml-3 flex max-w-[190px] opacity-100"
                  : "ml-0 flex max-w-0 opacity-0 group-hover/sidebar:ml-3 group-hover/sidebar:max-w-[190px] group-hover/sidebar:opacity-100 group-focus-within/sidebar:ml-3 group-focus-within/sidebar:max-w-[190px] group-focus-within/sidebar:opacity-100"
              )
        )}>
          <span className="truncate">{item.label}</span>
          {item.showAlertDot && (
            <span className="ml-2 h-2 w-2 shrink-0 rounded-full bg-[#DC2626]" aria-label="Verification required" />
          )}
        </div>
      </Link>
    );
  };

  return (
    <aside className={cn(
      isMobile ? "flex h-full flex-col bg-white" : "flex h-full w-full flex-col overflow-x-hidden overflow-y-auto bg-white border-r border-[#E7E3E0] no-scrollbar",
      className
    )}>
      <div className="shrink-0 px-3 pt-4 pb-2">
        {showFullChrome ? (
          <>
            <div className="flex items-center justify-between gap-2 px-2 pb-3.5">
              <Link href="/client/dashboard" onClick={onLinkClick} className="flex items-center">
                <Image src="/assets/sgm-icon.svg" alt="Skydale Global Markets" width={30} height={30} className="h-[30px] w-[30px] object-contain" priority />
              </Link>
              {isMobile && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close navigation"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E3E0] text-[#191719] transition hover:bg-[#F8F4EF] dark:border-[#1E3044] dark:text-[#CBD5E1]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="rounded-xl border border-[#D8EBDC] bg-[#F1FAF2] px-3.5 py-2.5 dark:border-[#1E3044] dark:bg-[#132C1B]/60">
              <p className="text-xs font-medium text-[#4A5B6D] dark:text-[#CBD5E1]">Client</p>
              <span
                className={cn(
                  "mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white",
                  isVerified ? "bg-[#F36B0B]" : isPending ? "bg-[#F59E0B]" : "bg-[#F59E0B]"
                )}
              >
                {isVerified ? "VERIFIED" : isPending ? "PENDING" : "UNVERIFIED"}
              </span>
            </div>
          </>
        ) : (
          <Link
            href="/client/dashboard"
            onClick={onLinkClick}
            title="Skydale Global Market"
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8EBDC] bg-[#F1FAF2] text-xs font-bold tracking-tight text-[#D95800] transition-colors hover:bg-[#F8F4EF] dark:border-[#1E3044] dark:bg-[#132C1B] dark:text-[#FF9A55]"
          >
            <Image src="/assets/sgm-icon.svg" alt="SGM" width={36} height={36} className="h-9 w-9 rounded-lg" />
          </Link>
        )}
      </div>

      <nav aria-label="Workspace navigation" className="min-h-0 flex-1 space-y-5 overflow-y-auto py-3 no-scrollbar">
        {sections.map((section) => (
          <div key={section.title} className="space-y-0.5">
            <h3 className={cn(
              "mb-1.5 overflow-hidden whitespace-nowrap px-5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#777477]",
              !isMobile && (expanded ? "block opacity-100" : "hidden opacity-0 group-hover/sidebar:block group-hover/sidebar:opacity-100 group-focus-within/sidebar:block group-focus-within/sidebar:opacity-100")
            )}>
              {section.title}
            </h3>
            {section.items.map(renderItem)}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-[#E7E3E0] bg-white px-3 py-2.5 dark:border-[#1E3044] dark:bg-[#101B28]">
        {showFullChrome ? (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-[#191719] dark:text-[#CBD5E1]">
              <span className="h-2 w-2 rounded-full bg-[#F36B0B]" aria-hidden="true" />
              <span>Online</span>
            </span>
            <Link
              href="/help"
              onClick={onLinkClick}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#777477] transition-colors hover:bg-[#F8F4EF] hover:text-[#191719] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F36B0B]"
            >
              <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>{t("nav.help")}</span>
            </Link>
          </div>
        ) : (
          <Link
            href="/help"
            onClick={onLinkClick}
            title={t("nav.help")}
            className="flex min-h-9 items-center justify-center gap-2 rounded-lg px-2 text-xs font-medium text-[#777477] transition-colors hover:bg-[#F8F4EF] hover:text-[#191719]"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#F36B0B]" aria-hidden="true" />
            <HelpCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          </Link>
        )}
      </div>
    </aside>
  );
}
