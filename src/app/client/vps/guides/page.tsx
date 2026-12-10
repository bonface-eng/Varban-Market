import Link from "next/link";
import placeholderImages from "@/app/lib/placeholder-images.json";
import VpsPageBanner from "@/components/vps/VpsPageBanner";
import VpsGuideProfileSummary from "@/components/vps/VpsGuideProfileSummary";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { ArrowRight, BookOpen, Monitor, ShieldCheck, Terminal, Workflow, Code2 } from "lucide-react";

const guides = [
  { slug: "windows-remote-desktop", title: "Connect from Windows", description: "Use Remote Desktop to connect to a Windows Server VPS, verify the host and secure the first login.", time: "8 min", icon: Monitor, category: "Connection" },
  { slug: "windows-powershell", title: "Windows PowerShell and CMD toolkit", description: "Detailed Windows VPS operations guide with downloadable PowerShell scripts, CMD launchers, RDP profile setup, diagnostics and maintenance.", time: "30 min", icon: Code2, category: "Windows operations" },
  { slug: "linux-ssh", title: "Connect from Linux", description: "Ubuntu, Debian and other Linux workstations: SSH keys, fingerprint verification, diagnostics, secure sessions and copy-ready commands.", time: "18 min", icon: Terminal, category: "Linux" },
  { slug: "macos-ssh", title: "Connect from macOS", description: "Use Terminal, Keychain and OpenSSH to connect securely from a Mac, verify host identity and recover common connection issues.", time: "18 min", icon: Terminal, category: "macOS" },
  { slug: "windows-ssh", title: "Connect from Windows to Linux", description: "Use Windows Terminal and OpenSSH to manage a Linux VPS with protected keys and verified host identity.", time: "14 min", icon: Terminal, category: "Cross-platform" },
  { slug: "linux-rdp", title: "Connect from Linux to Windows", description: "Use a trusted Linux Remote Desktop client to access Windows Server with certificate checks and safe device redirection.", time: "14 min", icon: Monitor, category: "Cross-platform" },
  { slug: "macos-rdp", title: "Connect from macOS to Windows", description: "Use Microsoft supported Mac client to connect to Windows Server while protecting credentials and local resources.", time: "14 min", icon: Monitor, category: "Cross-platform" },
  { slug: "trading-platform", title: "Install your trading platform", description: "Prepare a stable desktop environment, install your platform and configure it to recover after restarts.", time: "12 min", icon: Workflow, category: "Applications" },
  { slug: "security-maintenance", title: "Security and maintenance", description: "Harden remote access, apply updates, configure backups and monitor server health.", time: "9 min", icon: ShieldCheck, category: "Operations" },
];

export default function VpsGuidesIndexPage() {
  return <AuthedLayout title="VPS setup guides" subtitle="Step-by-step instructions for connecting, configuring and maintaining your remote server">
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <VpsGuideProfileSummary />
      <VpsPageBanner eyebrow="Varban VPS knowledge base" title="Set up your server with confidence" description="Choose the guide that matches your computer and operating system. Use only the actual IP address, username, port and fingerprint supplied by your verified VPS provider." image={placeholderImages.mt5_hero.url} imageAlt="Professional trading floor and workstation environment"><Link href="/client/vps" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white">Back to plans</Link><Link href="/client/vps/setup" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#F36B0B] px-4 py-2.5 text-sm font-semibold text-white">Configure a server</Link></VpsPageBanner>
      <div className="grid gap-4 sm:grid-cols-2">
        {guides.map(({ slug, title, description, time, icon: Icon, category }) => <Link key={slug} href={"/client/vps/guides/" + slug} className="group rounded-2xl border border-[#E7E3E0] bg-white p-5 transition hover:border-[#B8CCF8] hover:shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#F36B0B]"><Icon className="h-5 w-5" /></span><span className="text-xs text-[#777477]">{time}</span></div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-[#F36B0B]">{category}</p><h2 className="mt-1 text-lg font-bold text-[#191719]">{title}</h2><p className="mt-2 text-sm leading-6 text-[#777477]">{description}</p>
          <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#F36B0B]">Open guide <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
        </Link>)}
      </div>
      <section className="rounded-xl border border-[#E7E3E0] bg-white p-5"><div className="flex items-center gap-3"><BookOpen className="h-5 w-5 text-[#F36B0B]" /><h2 className="font-semibold text-[#191719]">Need help choosing a guide?</h2></div><p className="mt-2 text-sm leading-6 text-[#777477]">Choose by both computers: Windows, Linux and macOS workstation instructions are available for SSH access to Linux servers and Remote Desktop access to Windows servers. The remote VPS image determines the protocol; your local computer determines the client steps.</p></section>
    </div>
  </AuthedLayout>;
}
