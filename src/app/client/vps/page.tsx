'use client';

/**
 * VPS catalogue and getting-started guide.
 *
 * Important: the current application has no trusted VPS ordering or provisioning
 * backend. This page therefore presents the catalogue and educational guidance
 * only; it must not simulate a purchase, provision a server, or display invented
 * connection details and resource telemetry.
 */

import React, { useMemo, useState } from 'react';
import placeholderImages from '@/app/lib/placeholder-images.json';
import VpsPageBanner from '@/components/vps/VpsPageBanner';
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthedLayout from '@/components/layout/AuthedLayout';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';
import { clientPageText } from '@/app/lib/client-page-translations';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Cpu,
  HardDrive,
  LockKeyhole,
  MemoryStick,
  Monitor,
  Server,
  ShieldCheck,
  Terminal,
  Wifi,
} from 'lucide-react';
import { cn } from '@/app/lib/utils';

interface VpsPlan {
  id: string;
  name: string;
  price: number;
  cpu: string;
  ram: string;
  storage: string;
  summary: string;
  bestFor: string;
  details: string[];
  recommended?: boolean;
}

const VPS_PLANS: VpsPlan[] = [
  {
    id: 'nvme-2',
    name: 'NVMe 2',
    price: 4.49,
    cpu: '1 vCPU',
    ram: '2 GB DDR5',
    storage: '50 GB NVMe',
    summary: 'A small starting configuration for one lightweight application.',
    bestFor: 'One trading terminal, a basic monitoring tool, or a small utility.',
    details: ['Lowest resource footprint', 'Best for one main application', 'Limited room for several services at once'],
  },
  {
    id: 'nvme-4',
    name: 'NVMe 4',
    price: 8.49,
    cpu: '2 vCPU',
    ram: '4 GB DDR5',
    storage: '100 GB NVMe',
    summary: 'A balanced option for a terminal and a few supporting tools.',
    bestFor: 'A trading terminal with alerts, monitoring, or a small automation service.',
    details: ['More memory for multitasking', 'Room for a small number of background services', 'A practical starting point for regular use'],
    recommended: true,
  },
  {
    id: 'nvme-8',
    name: 'NVMe 8',
    price: 12.49,
    cpu: '4 vCPU',
    ram: '8 GB DDR5',
    storage: '200 GB NVMe',
    summary: 'More capacity for several applications running at the same time.',
    bestFor: 'Multiple terminals, heavier automation, or several supporting services.',
    details: ['More CPU capacity for concurrent work', 'More memory for multiple applications', 'Additional storage for logs and application data'],
  },
  {
    id: 'nvme-16',
    name: 'NVMe 16',
    price: 25.99,
    cpu: '8 vCPU',
    ram: '16 GB DDR5',
    storage: '450 GB NVMe',
    summary: 'The largest configuration in the current catalogue.',
    bestFor: 'Resource-intensive workloads and several services running together.',
    details: ['Highest CPU and memory allocation in this catalogue', 'More room for application data and logs', 'Intended for users who know they need the extra capacity'],
  },
];

const sectionClass = 'rounded-2xl border border-[#DDE8DF] bg-white shadow-sm';
const labelClass = 'text-[11px] font-semibold uppercase tracking-[0.14em] text-[#788596]';

export default function ClientVpsPage() {
  const { locale, formatNumber } = useTranslation();
  const router = useRouter();
  const tx = (text: string) => clientPageText(locale, text);
  const [selectedPlanId, setSelectedPlanId] = useState('nvme-4');
  const [showAllSteps, setShowAllSteps] = useState(false);

  const selectedPlan = useMemo(
    () => VPS_PLANS.find((plan) => plan.id === selectedPlanId) ?? VPS_PLANS[1],
    [selectedPlanId],
  );

  const formatPrice = (price: number) =>
    `$${formatNumber(price, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <AuthedLayout title={c(locale, 'vpsTitle')} subtitle={c(locale, 'vpsSubtitle')}>
      <div className="mx-auto w-full max-w-7xl space-y-8 pb-16">
        <div className="flex flex-wrap gap-3"><Link href="/client/vps/guides" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#DDE8DF] bg-white px-5 py-3 text-sm font-semibold text-[#263445]">Setup guides</Link><Link href="/client/vps/billing" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#DDE8DF] bg-white px-5 py-3 text-sm font-semibold text-[#263445]">Billing and usage</Link></div>
        <VpsPageBanner eyebrow="Remote server hosting" title="Choose a server that fits the way you work" description="Compare verified VPS configurations, understand which workloads they suit, and follow dedicated instructions for connecting and preparing your trading environment." image={placeholderImages.infrastructure.url} imageAlt="Enterprise data-centre server infrastructure"><a href="#getting-started" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#35B83A] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2CA331]">Read the setup guide <ArrowDown className="h-4 w-4" /></a><Link href="/client/vps/guides" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/30 bg-white/10 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/20">Browse all guides</Link></VpsPageBanner>

        <section className="space-y-4" aria-labelledby="plans-heading">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className={labelClass}>{tx('Compare configurations')}</p>
              <h2 id="plans-heading" className="mt-1 text-xl font-bold text-[#172B45]">{tx('Available VPS plans')}</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-[#788596]">
                The plans are shown side by side on larger screens and stack neatly on phones. Select a plan to review its order summary and payment requirements.
              </p>
            </div>
            <span className="w-fit rounded-full border border-[#DDE8DF] bg-white px-3 py-1.5 text-xs font-medium text-[#788596]">
              4 configurations
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {VPS_PLANS.map((plan) => {
              const selected = selectedPlanId === plan.id;
              return (
                <article
                  key={plan.id}
                  className={cn(
                    'relative flex min-w-0 flex-col rounded-xl border bg-white p-5 transition-colors',
                    selected ? 'border-[#35B83A] ring-2 ring-[#35B83A]/15' : 'border-[#DDE8DF] hover:border-[#B9E2BD]',
                  )}
                >
                  {plan.recommended && (
                    <span className="absolute right-4 top-4 rounded-full bg-[#E7F7E8] px-2.5 py-0.5 text-[10px] font-semibold text-[#248F29]">
                      Good balance
                    </span>
                  )}
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#E7F7E8] text-[#35B83A]">
                    <Server className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-[#172B45]">{plan.name}</h3>
                  <p className="mt-1 min-h-[44px] text-sm leading-5 text-[#788596]">{tx(plan.summary)}</p>

                  <div className="my-5 border-y border-[#E7EFE8] py-4">
                    <p className="text-2xl font-bold tracking-tight text-[#172B45]">
                      {formatPrice(plan.price)}
                      <span className="ml-1 text-xs font-medium text-[#788596]">/ month</span>
                    </p>
                    <p className="mt-1 text-[11px] text-[#788596]">Catalogue price · USD</p>
                  </div>

                  <dl className="space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Cpu className="h-4 w-4 shrink-0 text-[#788596]" />
                      <div><dt className="sr-only">{tx('Processor')}</dt><dd className="font-semibold text-[#263445]">{plan.cpu}</dd></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <MemoryStick className="h-4 w-4 shrink-0 text-[#788596]" />
                      <div><dt className="sr-only">{tx('Memory')}</dt><dd className="font-semibold text-[#263445]">{plan.ram}</dd></div>
                    </div>
                    <div className="flex items-center gap-3">
                      <HardDrive className="h-4 w-4 shrink-0 text-[#788596]" />
                      <div><dt className="sr-only">{tx('Storage')}</dt><dd className="font-semibold text-[#263445]">{plan.storage}</dd></div>
                    </div>
                  </dl>

                  <div className="mt-auto pt-6">
                    <button
                      type="button"
                      onClick={() => { setSelectedPlanId(plan.id); router.push("/client/vps/payment?planId=" + encodeURIComponent(plan.id)); }}
                      aria-pressed={selected}
                      className={cn(
                        'flex h-10 w-full items-center justify-center gap-2 rounded-lg border px-4 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#35B83A] focus:ring-offset-2',
                        selected
                          ? 'border-[#35B83A] bg-[#35B83A] text-white hover:bg-[#2CA331]'
                          : 'border-[#DDE8DF] bg-white text-[#172B45] hover:border-[#35B83A] hover:bg-[#F2FAF3] hover:text-[#248F29]',
                      )}
                    >
                      {selected ? <><Check className="h-4 w-4" /> Selected</> : 'Select plan'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="rounded-xl border border-[#FDE7C2] bg-[#FFFAEB] px-4 py-3 text-sm leading-5 text-[#854D0E]">
            <strong>{tx('Checkout is not active yet.')}</strong> These are the current catalogue entries, not active servers. Prices and specifications must be confirmed with the hosting provider before an order can be placed. No payment will be taken from this page.
          </p>
        </section>

        <section className={cn(sectionClass, 'grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_1.2fr]')} aria-labelledby="recommendation-heading">
          <div>
            <p className={labelClass}>{tx('Your current selection')}</p>
            <h2 id="recommendation-heading" className="mt-1 text-xl font-bold text-[#172B45]">{selectedPlan.name}</h2>
            <p className="mt-2 text-sm leading-6 text-[#788596]">{tx(selectedPlan.bestFor)}</p>
            <p className="mt-4 text-2xl font-bold text-[#172B45]">
              {formatPrice(selectedPlan.price)} <span className="text-xs font-medium text-[#788596]">per month · catalogue price</span>
            </p>
          </div>
          <div className="rounded-xl bg-[#F7FBF7] p-4 sm:p-5">
            <h3 className="text-sm font-semibold text-[#263445]">What this configuration gives you</h3>
            <ul className="mt-3 space-y-2.5">
              {selectedPlan.details.map((detail) => (
                <li key={tx(detail)} className="flex items-start gap-2 text-sm leading-5 text-[#263445]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#35B83A]" /> {detail}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={cn(sectionClass, 'overflow-hidden')} aria-labelledby="comparison-heading">
          <div className="border-b border-[#E7EFE8] p-5 sm:px-7">
            <p className={labelClass}>{tx('At a glance')}</p>
            <h2 id="comparison-heading" className="mt-1 text-xl font-bold text-[#172B45]">{tx('Compare all four plans')}</h2>
            <p className="mt-1 text-sm text-[#788596]">{tx('Scroll horizontally on a small screen to compare every configuration.')}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead className="bg-[#F7FBF7] text-xs font-semibold uppercase tracking-wide text-[#788596]">
                <tr>
                  <th className="px-5 py-4 sm:px-7">{tx('Specification')}</th>
                  {VPS_PLANS.map((plan) => <th key={plan.id} className="px-4 py-4">{plan.name}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFE8] text-[#263445]">
                <tr><th className="px-5 py-4 font-medium sm:px-7">{tx('Monthly price')}</th>{VPS_PLANS.map((p) => <td key={p.id} className="px-4 py-4 font-semibold">{formatPrice(p.price)}</td>)}</tr>
                <tr><th className="px-5 py-4 font-medium sm:px-7">{tx('Processor')}</th>{VPS_PLANS.map((p) => <td key={p.id} className="px-4 py-4">{p.cpu}</td>)}</tr>
                <tr><th className="px-5 py-4 font-medium sm:px-7">{tx('Memory')}</th>{VPS_PLANS.map((p) => <td key={p.id} className="px-4 py-4">{p.ram}</td>)}</tr>
                <tr><th className="px-5 py-4 font-medium sm:px-7">{tx('Storage')}</th>{VPS_PLANS.map((p) => <td key={p.id} className="px-4 py-4">{p.storage}</td>)}</tr>
                <tr><th className="px-5 py-4 font-medium sm:px-7">{tx('Best suited for')}</th>{VPS_PLANS.map((p) => <td key={p.id} className="max-w-[220px] px-4 py-4 leading-5">{p.bestFor}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </section>

        <section id="getting-started" className="scroll-mt-24 space-y-5" aria-labelledby="guide-heading">
          <div>
            <p className={labelClass}>{tx('Setup and operating guide')}</p>
            <h2 id="guide-heading" className="mt-1 text-xl font-bold text-[#172B45]">{tx('How to connect to and use a VPS')}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-[#788596]">
              A VPS is a remote computer that stays online in a data centre. You connect to it over the internet, install the applications you need, and manage it much like a computer in front of you.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <article className={cn(sectionClass, 'p-5 sm:p-6')}>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#35B83A]"><Monitor className="h-5 w-5" /></div>
                <div><h3 className="font-semibold text-[#172B45]">{tx('Connect from Windows')}</h3><p className="text-xs text-[#788596]">{tx('For a VPS running Windows Server')}</p></div>
              </div>
              <ol className="mt-5 list-decimal space-y-3 pl-5 text-sm leading-6 text-[#263445]">
                <li>Ask your hosting provider for the server IP address, username, temporary password, and confirmation that Remote Desktop is enabled.</li>
                <li>On your computer, open <strong>Remote Desktop Connection</strong> (search for <code className="rounded bg-[#F0F8F2] px-1.5 py-0.5 text-xs">mstsc</code> in the Start menu).</li>
                <li>Enter the server IP address and select <strong>Connect</strong>.</li>
                <li>Sign in with the username and password supplied by the provider. Change the temporary password after the first login.</li>
              </ol>
            </article>

            <article className={cn(sectionClass, 'p-5 sm:p-6')}>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#35B83A]"><Terminal className="h-5 w-5" /></div>
                <div><h3 className="font-semibold text-[#172B45]">{tx('Connect from macOS or Linux')}</h3><p className="text-xs text-[#788596]">{tx('For a VPS running Linux')}</p></div>
              </div>
              <ol className="mt-5 list-decimal space-y-3 pl-5 text-sm leading-6 text-[#263445]">
                <li>Get the server IP address, SSH username, and private-key or password instructions from your hosting provider.</li>
                <li>Open Terminal. If your provider supplied an SSH key, save it securely and restrict access to the key file as instructed by the provider.</li>
                <li>Connect with <code className="break-all rounded bg-[#F0F8F2] px-1.5 py-0.5 text-xs">ssh username@SERVER_IP</code>, replacing both values with your server details.</li>
                <li>Verify the server fingerprint before accepting it. Never share your private key or login credentials.</li>
              </ol>
            </article>
          </div>

          <article className={cn(sectionClass, 'p-5 sm:p-6')}>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF7EB] text-[#35B83A]"><BookOpen className="h-5 w-5" /></div>
              <div><h3 className="font-semibold text-[#172B45]">{tx('Set up your trading tools')}</h3><p className="text-xs text-[#788596]">{tx('A practical first-session checklist')}</p></div>
            </div>
            <ol className="mt-5 grid gap-x-8 gap-y-4 text-sm leading-6 text-[#263445] sm:grid-cols-2">
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F0F8F2] text-xs font-bold text-[#263445]">1</span><span><strong className="text-[#263445]">{tx('Secure the server.')}</strong> Change temporary credentials, enable multi-factor authentication where supported, install updates, and configure the firewall.</span></li>
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F0F8F2] text-xs font-bold text-[#263445]">2</span><span><strong className="text-[#263445]">{tx('Install what you need.')}</strong> Add your broker or trading platform, browser, monitoring tools, and only the services you intend to use.</span></li>
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F0F8F2] text-xs font-bold text-[#263445]">3</span><span><strong className="text-[#263445]">{tx('Test before live use.')}</strong> Sign in to a demo account first. Check connectivity, time settings, platform updates, and recovery after a restart.</span></li>
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F0F8F2] text-xs font-bold text-[#263445]">4</span><span><strong className="text-[#263445]">{tx('Plan for restarts.')}</strong> Configure approved applications to start automatically, keep backups, and monitor CPU, memory, disk space, and network use.</span></li>
            </ol>
          </article>

          <div className="overflow-hidden rounded-2xl border border-[#D8E4FF] bg-[#F5F8FF]">
            <button
              type="button"
              onClick={() => setShowAllSteps((value) => !value)}
              aria-expanded={showAllSteps}
              className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-[#1849A9]"><ShieldCheck className="h-5 w-5" /> Security and ongoing maintenance</span>
              <ChevronDown className={cn('h-4 w-4 text-[#1849A9] transition-transform', showAllSteps && 'rotate-180')} />
            </button>
            {showAllSteps && (
              <div className="grid gap-4 border-t border-[#D8E4FF] px-5 py-5 text-sm leading-6 text-[#263445] sm:grid-cols-2">
                <p><LockKeyhole className="mr-2 inline h-4 w-4 text-[#35B83A]" /><strong>Protect access:</strong> use unique credentials, multi-factor authentication, and SSH keys where supported. Do not send passwords or private keys through chat.</p>
                <p><Wifi className="mr-2 inline h-4 w-4 text-[#35B83A]" /><strong>Limit network access:</strong> allow only the ports and trusted source addresses you need. Do not expose remote administration ports to everyone if your provider supports IP restrictions or a VPN.</p>
                <p><Activity className="mr-2 inline h-4 w-4 text-[#35B83A]" /><strong>Monitor resources:</strong> investigate sustained high CPU, memory pressure, low disk space, or repeated application restarts before adding more workloads.</p>
                <p><CircleHelp className="mr-2 inline h-4 w-4 text-[#35B83A]" /><strong>Keep a recovery plan:</strong> maintain backups of configuration and important files, know how to reset access, and check the provider's support and recovery process.</p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-[#DDE8DF] bg-white p-5 sm:p-6">
          <h2 className="text-base font-bold text-[#172B45]">Before you choose</h2>
          <p className="mt-2 text-sm leading-6 text-[#788596]">
            Confirm the operating system, data-centre location, network limits, backup policy, renewal price, and support terms with the hosting provider. The best plan depends on the applications you will run; more CPU or memory does not guarantee faster market execution or trading results.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#788596]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F8F2] px-3 py-1.5"><Check className="h-3.5 w-3.5 text-[#35B83A]" /> Clear plan comparison</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F8F2] px-3 py-1.5"><Check className="h-3.5 w-3.5 text-[#35B83A]" /> Setup instructions</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F8F2] px-3 py-1.5"><Check className="h-3.5 w-3.5 text-[#35B83A]" /> Security guidance</span>
          </div>
        </section>
      </div>
    </AuthedLayout>
  );
}
