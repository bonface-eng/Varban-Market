"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, Monitor, Globe, Briefcase, Target, 
  FileText, Clock, Star, Wallet, User, Bell, ShieldAlert,
  Share2, Newspaper, HelpCircle, Mail, Cpu,
  BarChart4, Calendar, Layers, Zap, ArrowLeftRight, RefreshCcw,
  Server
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
}

const SUPER_ADMIN_EMAILS = ['macos8388@gmail.com', 'gmaina424@gmail.com', 'sokkosasa@gmail.com', 'bonfacewana3072@gmail.com'];

export default function AuthedSidebar({ onLinkClick, className, isMobile = false, expanded = false }: AuthedSidebarProps) {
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
        { label: t('workspace.client.accountHub'), href: "/client/account", icon: User, description: t('workspace.accountHubDesc') },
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

  const renderItem = (item: any) => {
    const isActive = pathname === item.href || (item.href !== '/client/dashboard' && item.href !== '/client/markets' && pathname?.startsWith(item.href));
    
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onLinkClick}
        className={cn(
          isMobile
            ? "flex items-center px-5 py-3 text-[10px] font-bold uppercase tracking-widest transition-all border-l-2 whitespace-nowrap group/item"
            : cn("flex items-center py-3 text-[10px] font-bold uppercase tracking-widest transition-all border-l-2 whitespace-nowrap group/item", expanded ? "justify-start px-5" : "justify-center px-0"),
          isActive 
            ? "text-[#0055FF] bg-[#0055FF]/5 border-[#0055FF]" 
            : "text-[#6B7280] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] border-transparent"
        )}
      >
        <item.icon className={cn("w-4 h-4 shrink-0 transition-colors", isActive ? "text-[#0055FF]" : "text-[#6B7280]")} />
        <div className={cn(
          "min-w-0 flex-1 flex-col overflow-hidden whitespace-nowrap",
          isMobile ? "ml-6 flex" : cn("transition-[max-width,opacity,margin] duration-200", expanded ? "ml-6 flex max-w-[190px] opacity-100" : "ml-0 flex max-w-0 opacity-0 group-hover/sidebar:ml-6 group-hover/sidebar:max-w-[190px] group-hover/sidebar:opacity-100 group-focus-within/sidebar:ml-6 group-focus-within/sidebar:max-w-[190px] group-focus-within/sidebar:opacity-100")
        )}>
          <span>{item.label}</span>
          <span className="mt-0.5 max-w-[180px] text-[9px] font-medium normal-case leading-snug tracking-normal text-[#98A2B3] opacity-0 transition-opacity duration-200 group-hover/item:opacity-100">
            {item.description}
          </span>
        </div>
      </Link>
    );
  };

  return (
    <aside className={cn(
      isMobile ? "flex flex-col h-full bg-white" : "h-full w-full bg-white border-r border-[#E4E4E4] flex flex-col overflow-x-hidden overflow-y-auto no-scrollbar",
      className
    )}>
      <nav className="flex-grow py-6 space-y-6 overflow-y-auto no-scrollbar">
        {sections.map((section) => (
          <div key={section.title} className="space-y-1">
            <h3 className={cn(
              "mb-2 overflow-hidden whitespace-nowrap px-6 text-[9px] font-bold uppercase tracking-[0.2em] text-[#D1D5DB]",
              !isMobile && (expanded ? "block opacity-100" : "hidden opacity-0 group-hover/sidebar:block group-hover/sidebar:opacity-100 group-focus-within/sidebar:block group-focus-within/sidebar:opacity-100")
            )}>
              {section.title}
            </h3>
            {section.items.map(renderItem)}
          </div>
        ))}
      </nav>


    </aside>
  );
}
