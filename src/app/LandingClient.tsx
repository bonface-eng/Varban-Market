import Link from "next/link";
import { ArrowRight, CandlestickChart, Globe2, ShieldCheck, Smartphone, Zap } from "lucide-react";
import MarketHeroVisual from "@/components/marketing/MarketHeroVisual";
import HeroVideoBackground from "@/components/marketing/HeroVideoBackground";
import DeviceShowcase from "@/components/marketing/DeviceShowcase";

const features = [
  { icon: CandlestickChart, title: "Global markets", description: "Explore forex, crypto, indices and commodities." },
  { icon: Zap, title: "Responsive execution", description: "Place and manage orders from one workspace." },
  { icon: ShieldCheck, title: "Account controls", description: "Choose demo or live mode with clear risk information." },
  { icon: Smartphone, title: "Trade anywhere", description: "A focused experience across phone, tablet and desktop." },
];

const resources = [
  ["Markets", "/markets"], ["How trading works", "/how-it-works"],
  ["Standard account", "/accounts/standard"], ["Professional account", "/accounts/professional"],
  ["Demo account", "/accounts/demo"], ["Funding and withdrawals", "/how-it-works/payments"],
  ["Fees", "/terms/fees"], ["Order execution", "/terms/order-execution"],
  ["Client protection", "/protection"], ["Web terminal", "/client/terminal"],
  ["Desktop platform", "/platforms/desktop"], ["Mobile platform", "/platforms/mobile"],
  ["Market news", "/client/news"], ["Economic calendar", "/client/calendar"],
  ["Help centre", "/help"], ["About Skydale Global Market", "/about"],
  ["Contact", "/about/contact"], ["Licences", "/about/licenses"],
  ["Press", "/about/press"], ["Partners", "/client/referral"],
  ["Terms", "/terms"], ["Risk disclosure", "/risk-disclosure"],
] as const;

export default function HomePage() {
  return (
    <div className="min-h-full bg-[var(--bg)] text-[var(--text)]">
      <section className="hero-video-section relative isolate overflow-x-clip px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
        <HeroVideoBackground />
        <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[.92fr_1.08fr] lg:gap-12">
          <div className="hero-overlay-copy relative z-10 mx-auto min-w-0 max-w-xl text-center lg:mx-0 lg:text-left">
            <p className="hero-overlay-eyebrow mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[.12em]">
              <span className="h-2 w-2 rounded-full bg-[#F36B0B]" aria-hidden="true" /> Skydale Global Market
            </p>
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-[var(--hero-fg)] sm:text-5xl lg:text-[3.65rem]">Trade global markets with clarity</h1>
            <p className="mx-auto mt-5 max-w-lg text-sm leading-6 text-[var(--hero-muted)] sm:text-base lg:mx-0">
              Access forex, crypto, commodities and indices from one focused platform.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
              <Link href="/register" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-contrast)] transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]">
                Open an account <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/markets" className="hero-overlay-secondary inline-flex min-h-12 items-center justify-center rounded-lg border px-6 text-sm font-semibold transition">
                Explore markets
              </Link>
            </div>
            <p className="mx-auto mt-5 max-w-xl text-xs leading-5 text-[var(--hero-muted)] lg:mx-0">
              Trading involves significant risk and may result in loss. <Link className="font-semibold text-[var(--hero-link)] underline underline-offset-2" href="/risk-disclosure">Read the risk disclosure</Link>.
            </p>
          </div>
          <MarketHeroVisual />
        </div>
      </section>

      <section aria-label="Platform features" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, description }) => (
            <article key={title} className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-transform hover:-translate-y-0.5">
              <span className="market-feature-icon mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--primary)]"><Icon size={20} aria-hidden="true" /></span>
              <h2 className="text-base font-semibold">{title}</h2>
              <p className="mt-1.5 text-sm leading-5 text-[var(--text-muted)]">{description}</p>
            </article>
          ))}
        </div>
        <DeviceShowcase />
      </section>

      <section className="border-y border-[var(--border)] bg-[var(--surface)] px-4 py-10 sm:px-6 lg:py-14">
        <div className="mx-auto grid max-w-7xl items-start gap-8 lg:grid-cols-[.7fr_1.3fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--primary)]">Market access</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">One place to explore</h2>
            <p className="mt-3 max-w-sm text-sm leading-6 text-[var(--text-muted)]">Browse available instruments and open the terminal for current quotes and order details.</p>
            <Link href="/markets" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:underline">View all markets <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { pair: "EUR/USD", category: "Forex", href: "/client/terminal?symbol=EUR%2FUSD" },
              { pair: "GBP/USD", category: "Forex", href: "/client/terminal?symbol=GBP%2FUSD" },
              { pair: "USD/JPY", category: "Forex", href: "/client/terminal?symbol=USD%2FJPY" },
            ].map((market) => (
              <Link key={market.pair} href={market.href} className="flex min-h-24 items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 transition hover:border-[var(--primary)]">
                <span><span className="block text-base font-bold">{market.pair}</span><span className="mt-1 block text-xs text-[var(--text-muted)]">{market.category} · View terminal</span></span>
                <ArrowRight size={16} className="text-[var(--primary)]" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1fr] lg:py-16">
        <div>
          <div className="mb-5 flex items-center gap-2 text-[var(--primary)]"><Globe2 size={18} aria-hidden="true" /><span className="text-xs font-semibold uppercase tracking-widest">Get started</span></div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Explore Skydale Global Market</h2>
          <p className="mt-3 max-w-lg text-sm leading-6 text-[var(--text-muted)]">Find account, platform, funding, support and company information.</p>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            {resources.map(([label, href]) => <Link key={href} href={href} className="text-sm font-medium text-[var(--text-muted)] underline decoration-[var(--border)] underline-offset-4 hover:text-[var(--primary)]">{label}</Link>)}
          </div>
        </div>
          <div className="space-y-4">
          <aside aria-labelledby="risk-short-title" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h3 id="risk-short-title" className="text-base font-semibold">Trading involves risk</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">You could lose all the money committed to a trade. Only trade with money you can afford to lose.</p>
            <Link className="mt-3 inline-flex text-sm font-semibold text-[var(--primary)] underline underline-offset-2" href="/risk-disclosure">Read the full risk disclosure</Link>
          </aside>
          <details className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <summary className="cursor-pointer text-sm font-semibold">Company and regulatory information</summary>
            <div className="mt-4 space-y-3 text-sm leading-6 text-[var(--text-muted)]">
              <p>Review the company, licence and certificate information published by Skydale Global Market.</p>
              <div className="flex flex-wrap gap-x-5 gap-y-2"><Link className="font-semibold text-[var(--primary)] underline" href="/about">Company information</Link><Link className="font-semibold text-[var(--primary)] underline" href="/about/licenses">Licences and certificates</Link></div>
            </div>
          </details>
        </div>
      </section>

    </div>
  );
}
