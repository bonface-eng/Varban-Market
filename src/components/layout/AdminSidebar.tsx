'use client';

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShieldAlert, Users, Database, ArrowLeftRight, Settings, Inbox, ShieldCheck,
  Newspaper, DollarSign, Shield, Server, FileCheck, Sparkles, Activity, Webhook,
  ClipboardCheck, Bug, Wallet, Mail, X
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useTranslation } from "@/app/lib/i18n-context";

interface AdminSidebarProps {
  onLinkClick?: () => void;
  className?: string;
  isMobile?: boolean;
  expanded?: boolean;
  onClose?: () => void;
}

export default function AdminSidebar({ onLinkClick, className, isMobile = false, expanded = false, onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const showFullChrome = isMobile || expanded;
  const sections = [
    { title: "Command & Oversight", items: [
      { label: t('workspace.admin.oversightNode'), href: "/admin", icon: ShieldAlert, description: t('workspace.adminDescriptions.oversightNode') },
      { label: t('workspace.admin.aiCommand'), href: "/admin/ai", icon: Sparkles, description: t('workspace.adminDescriptions.aiCommand') },
    ] },
    { title: "People & Compliance", items: [
      { label: t('workspace.admin.userDirectory'), href: "/admin/users", icon: Users, description: t('workspace.adminDescriptions.userDirectory') },
      { label: t('workspace.admin.kycApprovals'), href: "/admin/kyc-approvals", icon: ShieldCheck, description: t('workspace.adminDescriptions.kycApprovals') },
      { label: t('workspace.admin.certificates'), href: "/admin/certificates", icon: FileCheck, description: t('workspace.adminDescriptions.certificates') },
    ] },
    { title: "Finance & Commercial", items: [
      { label: "Finance", href: "/admin/finance", icon: Wallet, description: "Deposits, withdrawals, M-Pesa prompts, disputes and the live financial ledger" },
      { label: "Automation Pricing", href: "/admin/automation-pricing", icon: DollarSign, description: "Set paid access and pricing for automation strategies" },
      { label: "Purchase Diagnostics", href: "/admin/purchase-tests", icon: ClipboardCheck, description: "Dry-run VPS and automation purchases without charging or provisioning" },
    ] },
    { title: "Markets & Trading", items: [
      { label: t('workspace.admin.marketSwitches'), href: "/admin/markets", icon: Database, description: t('workspace.adminDescriptions.marketSwitches') },
      { label: "Synthetic Markets", href: "/admin/synthetic-markets", icon: Activity, description: "Manage synthetic market feed and instrument configuration" },
      { label: "Derived Chart Designs", href: "/admin/derived-chart-design", icon: Activity, description: "Preview and publish Derived terminal chart presentations" },
      { label: "Derived Governance", href: "/admin/derived-live", icon: ShieldCheck, description: "Review evidence, model validation, treasury and live release readiness" },
      { label: "Forex Live Governance", href: "/admin/standard-live", icon: ShieldCheck, description: "Assign the two release administrators and control Standard Forex/Crypto live activation" },
    ] },
    { title: "Platform & Infrastructure", items: [
      { label: t('workspace.admin.storageNode'), href: "/admin/storage", icon: Server, description: t('workspace.adminDescriptions.storageNode') },
      { label: "VPS Infrastructure", href: "/admin/vps-infrastructure", icon: Server, description: "Physical server connection, VPS plans, regions and provisioning readiness" },
      { label: "Security & Integrations", href: "/admin/security", icon: ShieldAlert, description: "Missing credentials, provider readiness and suspicious access activity" },
      { label: "API Error Monitoring", href: "/admin/api-observability", icon: Bug, description: "Central error logs for external API keys and internal platform endpoints" },
      { label: "Vercel Webhooks", href: "/admin/vercel-webhooks", icon: Webhook, description: "Inspect signed Vercel deployment event deliveries" },
    ] },
    { title: "Content & Support", items: [
      { label: t('workspace.admin.intelligenceDesk'), href: "/admin/articles", icon: Newspaper, description: t('workspace.adminDescriptions.intelligenceDesk') },
      { label: t('workspace.admin.supportInbox'), href: "/admin/inbox", icon: Inbox, description: t('workspace.adminDescriptions.supportInbox') },
      { label: "Email Centre", href: "/admin/email-center", icon: Mail, description: "Send communications to selected clients, staff and administrators" },
    ] },
    { title: "Audit & Configuration", items: [
      { label: t('workspace.admin.auditLogs'), href: "/admin/audit-logs", icon: Shield, description: t('workspace.adminDescriptions.auditLogs') },
      { label: t('workspace.admin.platformSettings'), href: "/admin/settings", icon: Settings, description: t('workspace.adminDescriptions.platformSettings') },
    ] },
  ];
  const renderItems = () => sections.map(section => (
    <section key={section.title} aria-label={section.title} className="space-y-0.5">
      <h2 className={cn("mb-1.5 overflow-hidden whitespace-nowrap px-5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#777477]", !isMobile && (expanded ? "block" : "hidden group-hover/sidebar:block group-focus-within/sidebar:block"))}>
        {section.title}
      </h2>
      {section.items.map(item => {
        const isActive = pathname === item.href || (item.href !== "/admin" && pathname?.startsWith(item.href + "/"));
        return <Link key={item.href} href={item.href} onClick={onLinkClick} title={item.description} aria-current={isActive ? "page" : undefined}
          className={cn("flex items-center rounded-lg py-2 text-[13px] font-medium transition-colors whitespace-nowrap group/item",
            isMobile ? "mx-2.5 px-3" : expanded ? "mx-2.5 justify-start px-3" : "mx-1.5 justify-center px-0 group-hover/sidebar:mx-2.5 group-hover/sidebar:justify-start group-hover/sidebar:px-3 group-focus-within/sidebar:mx-2.5 group-focus-within/sidebar:justify-start group-focus-within/sidebar:px-3",
            isActive ? "bg-[#F8F4EF] text-[#D95800] font-semibold" : "text-[#191719] hover:bg-[#F2FAF3] hover:text-[#191719]")}>
          <item.icon className={cn("h-4 w-4 shrink-0 transition-colors", isActive ? "text-[#F36B0B]" : "text-[#64748B] group-hover/item:text-[#191719]")} />
          <div className={cn("min-w-0 overflow-hidden whitespace-nowrap", isMobile ? "ml-3 flex" : cn("transition-[max-width,opacity,margin] duration-200", expanded ? "ml-3 flex max-w-[190px] opacity-100" : "ml-0 flex max-w-0 opacity-0 group-hover/sidebar:ml-3 group-hover/sidebar:max-w-[190px] group-hover/sidebar:opacity-100 group-focus-within/sidebar:ml-3 group-focus-within/sidebar:max-w-[190px] group-focus-within/sidebar:opacity-100"))}>
            <span className="truncate">{item.label}</span>
          </div>
        </Link>;
      })}
    </section>
  ));
  return <aside className={cn(isMobile ? "flex h-full min-h-0 flex-col overflow-hidden bg-white" : "h-full w-full bg-white flex flex-col overflow-x-hidden overflow-y-auto no-scrollbar", className)}>
    <div className="shrink-0 px-3 pt-4 pb-2">
      {showFullChrome ? (
        <>
          <div className="flex items-center justify-between gap-2 px-2 pb-3.5">
            <Link href="/admin" onClick={onLinkClick} className="flex items-center">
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
            <p className="text-xs font-medium text-[#4A5B6D] dark:text-[#CBD5E1]">Administrator</p>
            <span className="mt-1.5 inline-flex items-center rounded-full bg-[#F36B0B] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              AUTHORIZED
            </span>
          </div>
        </>
      ) : (
        <Link
          href="/admin"
          onClick={onLinkClick}
          title="SGM Admin"
          className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8EBDC] bg-[#F1FAF2] text-xs font-bold tracking-tight text-[#D95800] transition-colors hover:bg-[#F8F4EF] dark:border-[#1E3044] dark:bg-[#132C1B] dark:text-[#FF9A55]"
        >
          AD
        </Link>
      )}
    </div>
    <nav aria-label="Admin navigation" className={cn("min-h-0 flex-1 overscroll-contain", isMobile ? "overflow-y-auto overflow-x-hidden touch-pan-y [-webkit-overflow-scrolling:touch] pb-6" : "overflow-y-auto no-scrollbar")}>
      <div className="space-y-4 py-3">{renderItems()}</div>
    </nav>
    <div className="shrink-0 border-t border-[#E7E3E0] bg-white px-3.5 py-2.5 dark:border-[#1E3044] dark:bg-[#101B28]">
      <div className={cn("flex items-center gap-2", showFullChrome ? "justify-between" : "justify-center")}>
        {showFullChrome && (
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[#191719] dark:text-[#CBD5E1]">
            <span className="h-2 w-2 rounded-full bg-[#F36B0B]" aria-hidden="true" />
            <span>Online</span>
          </span>
        )}
        <Link href="/client/dashboard" onClick={onLinkClick} title={t("workspace.traderMode")} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#D95800] transition-colors hover:bg-[#F8F4EF]">
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
          <span className={cn("overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-200", !isMobile && (expanded ? "max-w-[140px] opacity-100" : "max-w-0 opacity-0 group-hover/sidebar:max-w-[140px] group-hover/sidebar:opacity-100 group-focus-within/sidebar:max-w-[140px] group-focus-within/sidebar:opacity-100"))}>{t("workspace.traderMode")}</span>
        </Link>
      </div>
    </div>
  </aside>;
}
