"use client";

import Link from "next/link";
import { AVAILABLE_INSTRUMENTS } from "@/app/lib/instruments";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";

/**
 * @fileOverview Shared, crawlable text blocks for public landing/info pages.
 * Every statement here is derived from the platform code (instruments.ts,
 * ExecutionTicket, deposit/withdraw forms) or from the published Terms pages
 * (fees, order execution, AML/KYC, risk warning). Do not add figures that are
 * not stated in those sources. Copy is English-only.
 */

const CATEGORY_ORDER = ["Forex", "Crypto", "Equities", "Indices", "Commodities"] as const;

const usd = (n: number, locale: string) => new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

function Section({ label, title, children, tone = "blue" }: { label: string; title: string; children: React.ReactNode; tone?: "blue" | "green" | "red" }) {
  const color = tone === "green" ? "text-[#16835B]" : tone === "red" ? "text-[#C43D3D]" : "text-[#0055FF]";
  return (
    <section className="bg-white border border-[#E4E4E4] p-8 md:p-10 space-y-5 text-[#0A0A0A]">
      <div>
        <span className={`text-[10px] font-bold uppercase tracking-[0.2em] block mb-1 ${color}`}>{label}</span>
        <h2 className="text-xl md:text-2xl font-bold uppercase tracking-tight">{title}</h2>
      </div>
      <div className="text-xs text-[#6B7280] leading-relaxed space-y-4">{children}</div>
    </section>
  );
}

export function InfoCtas({ className = "" }: { className?: string }) {
  const { locale } = useTranslation();
  return (
    <div className={`flex flex-col sm:flex-row gap-3 ${className}`}>
      <Link href="/register" className="bg-[#0055FF] hover:bg-[#0044cc] text-white px-8 py-3.5 text-[10px] font-bold uppercase tracking-widest transition-colors text-center">
        {m(locale, "openAccount")}
      </Link>
      <Link href="/login" className="bg-white border border-[#0A0A0A] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white px-8 py-3.5 text-[10px] font-bold uppercase tracking-widest transition-colors text-center">
        {m(locale, "tryDemo")}
      </Link>
      <Link href="/help" className="bg-white border border-[#E4E4E4] text-[#6B7280] hover:text-[#0A0A0A] px-8 py-3.5 text-[10px] font-bold uppercase tracking-widest transition-colors text-center">
        {m(locale, "helpCentre")}
      </Link>
    </div>
  );
}

export function WhatIsVarban() {
  const { locale } = useTranslation();
  const groups = CATEGORY_ORDER.map((cat) => {
    const items = AVAILABLE_INSTRUMENTS.filter((i) => i.category === cat);
    return {
      cat,
      items,
      min: Math.min(...items.map((i) => i.minStake)),
      max: Math.max(...items.map((i) => i.maxStake)),
    };
  }).filter((g) => g.items.length > 0);

  return (
    <Section label={m(locale, "overview")} title={m(locale, "whatIs")}>
      <p>{m(locale, "whatIsBody")}</p>
      <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A] pt-2">{m(locale, "tradeable")}</h3>
      <p>{m(locale, "marketCount", { count: AVAILABLE_INSTRUMENTS.length, categories: groups.length })}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((g) => (
          <div key={g.cat} className="border border-[#E4E4E4] bg-[#F7F7F5] p-4 space-y-2">
            <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{g.cat === "Indices" ? "Equity indices" : g.cat}</h4>
            <p className="text-[11px] text-[#0A0A0A] font-mono leading-relaxed">{g.items.map((i) => i.symbol).join(", ")}</p>
            <p className="text-[10px] text-[#6B7280]">{m(locale, "stakeRange", { min: usd(g.min, locale), max: usd(g.max, locale) })}</p>
          </div>
        ))}
      </div>
      <p>
        {m(locale, "seeMarkets")} <Link href="/markets" className="text-[#0055FF] font-bold hover:underline">{m(locale, "marketsPage")}</Link>.
      </p>
    </Section>
  );
}

export function HowTradingWorks() {
  const { locale } = useTranslation();
  return (
    <Section label={m(locale, "trading")} title={m(locale, "howTrading")}>
      <p>{m(locale, "orderTicket")}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-[#E4E4E4] p-5 space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "spot")}</h3>
          <ul className="list-disc pl-4 space-y-1">
            <li>{m(locale, "direction")}</li>
            <li>{m(locale, "orderType")}</li>
            <li>{m(locale, "amount")}</li>
            <li>{m(locale, "risk")}</li>
            <li>{m(locale, "stopLoss")}</li>
          </ul>
        </div>
        <div className="border border-[#E4E4E4] p-5 space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "duration")}</h3>
          <ul className="list-disc pl-4 space-y-1">
            <li>Direction: Buy / Long or Sell / Short.</li>
            <li>{m(locale, "durationChoice")}</li>
            <li>{m(locale, "stake")}</li>
            <li>{m(locale, "settle")}</li>
            <li>{m(locale, "earlyClose")}</li>
          </ul>
        </div>
      </div>
      <p>
        {m(locale, "maximumLoss")} {m(locale, "read")} the{" "}
        <Link href="/terms/order-execution" className="text-[#0055FF] font-bold hover:underline">{m(locale, "orderTerms")}</Link> and the{" "}
        <Link href="/how-it-works" className="text-[#0055FF] font-bold hover:underline">{m(locale, "stepGuide")}</Link> for details.
      </p>
    </Section>
  );
}

export function FundingAndWithdrawals() {
  const { locale } = useTranslation();
  return (
    <Section label={m(locale, "wallet")} title={m(locale, "funding")} tone="green">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-[#E4E4E4] p-5 space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "depositing")}</h3>
          <ul className="list-disc pl-4 space-y-1">
            <li>{m(locale, "cardDeposit")}</li>
            <li>{m(locale, "cryptoDeposit")}</li>
          </ul>
        </div>
        <div className="border border-[#E4E4E4] p-5 space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "withdrawing")}</h3>
          <ul className="list-disc pl-4 space-y-1">
            <li>{m(locale, "cryptoWithdraw")}</li>
            <li>{m(locale, "processing")}</li>
            <li>{m(locale, "ownName")}</li>
          </ul>
        </div>
      </div>
      <p>
        See <Link href="/how-it-works/payments" className="text-[#0055FF] font-bold hover:underline">{m(locale, "paymentMethods")}</Link> and{" "}
        <Link href="/terms/fees" className="text-[#0055FF] font-bold hover:underline">{m(locale, "fees")}</Link> {m(locale, "forCurrentLimits")}
      </p>
    </Section>
  );
}

export function VerificationSteps() {
  const { locale } = useTranslation();
  return (
    <Section label={m(locale, "verification")} title={m(locale, "identity")} tone="green">
      <p>{m(locale, "verifyIntro")}</p>
      <ol className="list-decimal pl-5 space-y-1">
        <li><strong className="text-[#0A0A0A]">{m(locale, "basic")}:</strong> {m(locale, "basicDesc")}</li>
        <li><strong className="text-[#0A0A0A]">{m(locale, "verified")}:</strong> {m(locale, "verifiedDesc")}</li>
        <li><strong className="text-[#0A0A0A]">{m(locale, "full")}:</strong> {m(locale, "fullDesc")}</li>
      </ol>
      <p>
        {m(locale, "reviewTime")} {m(locale, "detailsAreIn")}{" "}
        <Link href="/help/kyc" className="text-[#0055FF] font-bold hover:underline">{m(locale, "kycGuide")}</Link> and the{" "}
        <Link href="/terms/aml-kyc" className="text-[#0055FF] font-bold hover:underline">{m(locale, "identityRules")}</Link>.
      </p>
    </Section>
  );
}

export function FeesSummary() {
  const { locale } = useTranslation();
  return (
    <Section label={m(locale, "costs")} title={m(locale, "feesTitle")}>
      <ul className="list-disc pl-4 space-y-1">
        <li>{m(locale, "commission")}</li>
        <li>{m(locale, "payout")}</li>
        <li>{m(locale, "withdrawalFee")}</li>
        <li>{m(locale, "conversionFee")}</li>
        <li>{m(locale, "bonus")}</li>
      </ul>
      <p>
        {m(locale, "fullDetailsAreOn")} <Link href="/terms/fees" className="text-[#0055FF] font-bold hover:underline">{m(locale, "feePage")}</Link>.
      </p>
    </Section>
  );
}

export function RiskWarningBlock() {
  const { locale } = useTranslation();
  return (
    <section className="bg-[#F7F7F5] border-l-4 border-[#C43D3D] p-8 space-y-3" aria-labelledby="risk-warning-heading">
      <h2 id="risk-warning-heading" className="font-bold text-[#C43D3D] uppercase text-[10px] tracking-[0.2em]">{m(locale, "riskWarning")}</h2>
      <p className="font-bold uppercase leading-relaxed text-[11px] text-[#0A0A0A]">
        {m(locale, "riskLead")}
      </p>
      <p className="text-xs text-[#6B7280] leading-relaxed">
        You can lose all of the money you commit to any single trade. Trades are settled through Varban&apos;s own system with no outside clearing house,
        and network speed can affect the price you get when you open or close a trade. Read the full{" "}
        <Link href="/risk-disclosure" className="text-[#0055FF] font-bold hover:underline">{m(locale, "riskPage")}</Link> {m(locale, "beforeTrade")}.
      </p>
    </section>
  );
}

export function AccountTypesBlock() {
  const { locale } = useTranslation();
  return (
    <Section label={m(locale, "accounts")} title={m(locale, "accountTypes")}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border border-[#E4E4E4] p-5 space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "demo")}</h3>
          <p>{m(locale, "demoDesc")} <Link href="/accounts/demo" className="text-[#0055FF] font-bold hover:underline">{m(locale, "demoAccount")}</Link>.</p>
        </div>
        <div className="border border-[#E4E4E4] p-5 space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "standard")}</h3>
          <p>{m(locale, "standardDesc")} <Link href="/accounts/standard" className="text-[#0055FF] font-bold hover:underline">{m(locale, "standardAccounts")}</Link>.</p>
        </div>
        <div className="border border-[#E4E4E4] p-5 space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "professional")}</h3>
          <p>{m(locale, "professionalDesc")} <Link href="/accounts/professional" className="text-[#0055FF] font-bold hover:underline">{m(locale, "professionalAccounts")}</Link>.</p>
        </div>
      </div>
      <p>{m(locale, "spreads")}</p>
    </Section>
  );
}
