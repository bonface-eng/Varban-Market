'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShieldAlert, Users, Database, ArrowLeftRight, Settings, Inbox, ShieldCheck,
  Newspaper, DollarSign, Shield, Server, FileCheck, Sparkles, Activity, Webhook,
  ClipboardCheck, Bug, Wallet, Mail
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useTranslation } from "@/app/lib/i18n-context";

interface AdminSidebarProps {
  onLinkClick?: () => void;
  className?: string;
  isMobile?: boolean;
  expanded?: boolean;
}

export default function AdminSidebar({ onLinkClick, className, isMobile = false, expanded = false }: AdminSidebarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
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
    <section key={section.title} aria-label={section.title} className="space-y-1">
      <h2 className={cn("mb-2 overflow-hidden whitespace-nowrap px-5 text-[9px] font-bold uppercase tracking-[0.18em] text-[#98A2B3]", !isMobile && (expanded ? "block" : "hidden group-hover/sidebar:block group-focus-within/sidebar:block"))}>
        {section.title}
      </h2>
      {section.items.map(item => {
        const isActive = pathname === item.href || (item.href !== "/admin" && pathname?.startsWith(item.href + "/"));
        return <Link key={item.href} href={item.href} onClick={onLinkClick} aria-current={isActive ? "page" : undefined}
          className={cn("flex items-center py-3 text-[10px] font-bold uppercase tracking-widest transition-all border-l-2 whitespace-nowrap group/item",
            isMobile ? "px-5" : expanded ? "justify-start px-5" : "justify-center px-0",
            isActive ? "text-[#0055FF] bg-[#0055FF]/5 border-[#0055FF]" : "text-[#6B7280] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] border-transparent")}>
          <item.icon className={cn("w-4 h-4 shrink-0 transition-colors", isActive ? "text-[#0055FF]" : "text-[#6B7280]")} />
          <div className={cn("min-w-0 flex-col overflow-hidden whitespace-nowrap", isMobile ? "ml-6 flex" : cn("transition-[max-width,opacity,margin] duration-200", expanded ? "ml-6 flex max-w-[190px] opacity-100" : "ml-0 flex max-w-0 opacity-0 group-hover/sidebar:ml-6 group-hover/sidebar:max-w-[190px] group-hover/sidebar:opacity-100 group-focus-within/sidebar:ml-6 group-focus-within/sidebar:max-w-[190px] group-focus-within/sidebar:opacity-100"))}>
            <span>{item.label}</span>
            <span className="text-[9px] font-medium text-[#98A2B3] opacity-0 group-hover/item:opacity-100 transition-opacity duration-200 normal-case tracking-normal leading-snug mt-0.5 max-w-[180px]">{item.description}</span>
          </div>
        </Link>;
      })}
    </section>
  ));
  return <aside className={cn(isMobile ? "flex h-full min-h-0 flex-col overflow-hidden bg-white" : "h-full w-full bg-white flex flex-col overflow-x-hidden overflow-y-auto no-scrollbar", className)}>
    <nav aria-label="Admin navigation" className={cn("min-h-0 flex-1 overscroll-contain", isMobile ? "overflow-y-auto overflow-x-hidden touch-pan-y [-webkit-overflow-scrolling:touch] pb-6" : "overflow-visible")}>
      <div className="space-y-5 py-6">{renderItems()}</div>
    </nav>
    <div className="shrink-0 border-t border-[#E4E4E4] bg-white">
      <Link href="/client/dashboard" onClick={onLinkClick} className="flex items-center h-14 px-5 text-[10px] font-bold uppercase tracking-widest text-[#0055FF] hover:bg-[#0055FF]/5 transition-all">
        <ArrowLeftRight className="w-4 h-4 shrink-0" />
        <span className={cn("ml-6 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-200", !isMobile && (expanded ? "max-w-[190px] opacity-100" : "max-w-0 opacity-0"))}>{t("workspace.traderMode")}</span>
      </Link>
    </div>
  </aside>;
}
