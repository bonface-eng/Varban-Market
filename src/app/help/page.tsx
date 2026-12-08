"use client";

import AppSelect from "@/components/ui/app-select";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight, ChevronDown, ChevronUp, BookOpen, MessageCircle } from "lucide-react";
import { useUser } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { Card } from "@/components/ui/card";
import { cn } from "@/app/lib/utils";
import AuthedLayout from "@/components/layout/AuthedLayout";
import LoadingOverlay from "@/components/shared/LoadingOverlay";

const GUIDES = [
  { title: "Trading terminal", slug: "terminal", desc: "Understand the market selector, chart, order controls, demo mode and trade lifecycle." },
  { title: "Derived hub", slug: "derived", desc: "Learn synthetic indices, digit contracts, last-digit statistics, duration and contract history." },
  { title: "Markets and prices", slug: "markets", desc: "Learn about available instruments, live prices, sessions and synthetic-feed status." },
  { title: "Wallet and funds", slug: "vaults", desc: "Understand balances, deposits, withdrawals, transaction status and account modes." },
  { title: "Verification", slug: "kyc", desc: "Prepare identity documents and follow the review status of your verification." },
  { title: "Account security", slug: "security", desc: "Protect your account, manage sessions and understand security checks." },
  { title: "Referrals", slug: "referral", desc: "Find your referral link and understand referral activity." },
];

const FAQS = [
  ["Getting started", "How do I start using Varban Markets?", "Create an account, sign in, review the platform guides, and start in Demo mode. Open the Trading Terminal for standard market contracts or the Derived Hub for synthetic-index contracts. Learn the controls before placing an order."],
  ["Getting started", "What is the difference between the Trading Terminal and Derived Hub?", "The Trading Terminal is the standard chart-based workspace for the instruments and contract types shown there. The Derived Hub focuses on synthetic indices and digit-based contracts, with live tick statistics and its own contract controls."],
  ["Getting started", "Should I use Demo or Real mode first?", "Use Demo mode first. It is intended for learning the interface and testing your process without risking deposited funds. Demo results do not guarantee real-market results."],
  ["Getting started", "How do I switch account mode?", "Use the account-mode control in the trading workspace or profile area where available. Check the displayed balance and mode label before confirming every order."],
  ["Terminal", "How do I place a trade in the Trading Terminal?", "Select an instrument, review its live chart and price, choose the order direction, enter a stake and any available duration or risk settings, review the confirmation details, then submit. Confirm the resulting position appears in your open trades."],
  ["Terminal", "What does Buy or Rise mean?", "A Buy/Rise position generally benefits when the contract's settlement price is above its entry price. The exact rule depends on the contract shown in the order ticket; read the displayed terms before submitting."],
  ["Terminal", "What does Sell or Fall mean?", "A Sell/Fall position generally benefits when the settlement price is below its entry price. The contract ticket is the source of truth for the specific settlement rule."],
  ["Terminal", "What is the chart used for?", "The chart displays the selected instrument's price movement. Use it to observe price action and available indicators. A chart is an aid to analysis, not a promise of future direction."],
  ["Terminal", "Why can I not place an order?", "Check that you are signed in, the selected market is available, the stake meets the displayed minimum, the balance is sufficient, the feed is current, and no order is already processing. Read any error shown by the order panel."],
  ["Terminal", "Can I close a trade early?", "Only if the specific contract and workspace expose an Early Close action. Availability and the amount returned can vary; review the quote shown before confirming."],
  ["Derived Hub", "What are synthetic indices?", "Synthetic indices are algorithmically generated instruments available through the Derived Hub. Their movement is not the same as a traditional exchange-traded asset. Review the instrument description and feed status before trading."],
  ["Derived Hub", "How do I place a Derived contract?", "Open Derived Hub, choose a synthetic index, select a contract type and direction, choose a digit if the contract requires one, set stake and duration, review the terms and potential payout shown, then confirm. Verify the contract appears in open activity."],
  ["Derived Hub", "What are the last-digit circles?", "They summarize the distribution of the final displayed price digit across the currently observed tick sample. They describe recent observations only; they do not predict the next digit."],
  ["Derived Hub", "What do the red and green digit borders mean?", "They are visual indicators used by the current digit-statistics display. Read the legend shown in the widget. A color or frequency count is not a trading signal or a guarantee."],
  ["Derived Hub", "What is a tick duration?", "A tick duration ends after the selected number of feed ticks rather than after a wall-clock minute. The actual elapsed time can vary with feed cadence."],
  ["Derived Hub", "What is the difference between Matches and Differs?", "A Matches contract is based on the selected final digit matching the contract condition at expiry; Differs is based on it not matching. Check the exact contract ticket and selected digit before submitting."],
  ["Derived Hub", "What is Over or Under?", "These digit contracts compare the final digit with the threshold selected in the ticket. The ticket's displayed rule defines whether the threshold itself is included."],
  ["Derived Hub", "Where can I see my Derived contract history?", "Open the Derived activity or history view. Open contracts and settled contracts should be distinguished by their status. If there are no account records, the history should remain empty rather than showing sample trades."],
  ["Derived Hub", "Why is my Derived history empty?", "History is tied to contracts recorded for your signed-in account and selected account mode. Check the account mode, confirm that a contract was successfully accepted, and refresh after settlement. Sample or demonstration rows should not be treated as account activity."],
  ["Balances", "What is the stake?", "The stake is the amount committed to a contract. Review the ticket to understand the maximum amount at risk and how any payout is calculated."],
  ["Balances", "Is the displayed payout guaranteed?", "No. A displayed potential payout depends on the contract terms and a successful outcome. It is not a guaranteed return. You can lose the stake."],
  ["Balances", "Why did my balance change?", "A balance can change after an accepted order reserves or deducts a stake, after settlement, or after a verified wallet transaction. Compare the balance with your open positions and transaction records."],
  ["Balances", "How do deposits and withdrawals work?", "Use the Wallet area and follow the payment method's instructions and status. Do not submit a payment twice while it is pending. Keep the transaction reference and contact support if the status does not update."],
  ["Balances", "Why is a deposit pending?", "A payment may be awaiting provider confirmation, network confirmation or an internal review. Check the transaction status and reference. Do not assume funds are available until the wallet shows the completed credit."],
  ["Account", "Why do I need identity verification?", "Some account and financial functions may require identity checks. Submit clear, valid documents through the verification flow and monitor the status in your account."],
  ["Account", "How do I change my language?", "Use the language selector in the account or workspace controls where available. Some pages may refresh their text after the language changes."],
  ["Account", "How do I change my profile photo?", "Open your profile settings and upload a supported image. If no photo is uploaded, the profile menu may offer a fallback avatar style."],
  ["Account", "How do I reset my password?", "Use the password-reset link on the sign-in page and follow the email instructions. Check spam or junk folders if the message does not arrive."],
  ["Account", "How do I sign out?", "Open the profile dropdown and choose Sign out. On a shared device, close the browser after signing out."],
  ["Privacy and security", "How do I manage cookies?", "Open Cookie settings from the privacy controls or the banner. Essential cookies remain enabled; optional preference, analytics and marketing categories can be changed."],
  ["Privacy and security", "How can I keep my account secure?", "Use a unique password, protect your email account, sign out on shared devices, never share verification codes, and contact support if you notice activity you do not recognize."],
  ["Troubleshooting", "Why is the chart not moving?", "Check your connection and the feed-status indicator, confirm the instrument is selected, and reload the workspace. If the feed is marked stale or unavailable, wait until it reports current data before placing a trade."],
  ["Troubleshooting", "Why is the price different from the one I saw earlier?", "Prices change continuously. The price shown when an order is accepted may differ from a value you saw moments earlier. Review the accepted entry price in the position details."],
  ["Troubleshooting", "What should I send support about a missing trade?", "Provide the account email, approximate time and timezone, workspace, instrument, account mode, stake, and any order reference or error message. Never send your password, one-time code or private keys."],
  ["Troubleshooting", "How do I report a technical problem?", "Use the Contact page and describe the steps that led to the issue, the page or feature affected, your device/browser, the time it happened and any non-sensitive reference number."],
];

export default function HelpPage() {
  const { user, loading } = useUser();
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [category, setCategory] = useState("All topics");
  const filteredGuides = useMemo(() => GUIDES.filter(g => [g.title, g.desc].join(" ").toLowerCase().includes(query.toLowerCase())), [query]);
  const filteredFaqs = useMemo(() => FAQS.map((faq, index) => ({ faq, index })).filter(({ faq }) => (category === "All topics" || faq[0] === category) && faq.join(" ").toLowerCase().includes(query.toLowerCase())), [query, category]);
  const categories = ["All topics", ...Array.from(new Set(FAQS.map(f => f[0])))];

  const content = (
    <div className="min-h-screen bg-[#F7F7F5] px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-6xl space-y-10">
        <header className="flex flex-col gap-5 border-b border-[#E4E4E4] pb-7 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.2em] text-[#0055FF]">{user ? "Your help center" : "Public help center"}</span>
            <h1 className="text-3xl font-bold tracking-tight text-[#0A0A0A]">{t("help.title")}</h1>
            <p className="mt-3 text-sm leading-6 text-[#667085]">Practical instructions for the Trading Terminal, Derived Hub, account, wallet, security and the rest of the platform.</p>
          </div>
          <label className="relative w-full md:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input value={query} onChange={e => setQuery(e.target.value)} type="search" placeholder="Search guides and questions" className="min-h-12 w-full rounded-xl border border-[#E5E7EB] bg-white py-3 pl-10 pr-4 text-sm text-[#111827] outline-none transition focus:border-[#9CA3AF] focus:ring-2 focus:ring-[#111827]/5" />
          </label>
        </header>

        <section className="space-y-4">
          <div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-[#374151]" /><h2 className="text-sm font-semibold text-[#111827]">Step-by-step guides</h2></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGuides.map(guide => <Link key={guide.slug} href={`/help/${guide.slug}`} className="group rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm transition hover:border-[#9CA3AF] hover:shadow-md"><h3 className="text-sm font-semibold text-[#111827]">{guide.title}</h3><p className="mt-2 text-sm leading-6 text-[#6B7280]">{guide.desc}</p><span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#374151]">Read guide <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" /></span></Link>)}
          </div>
          {filteredGuides.length === 0 && <p className="rounded-xl border border-[#E5E7EB] bg-white p-5 text-sm text-[#6B7280]">No guide matches that search.</p>}
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="border-b border-[#E5E7EB] p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-semibold text-[#111827]">Frequently asked questions</h2><p className="mt-1 text-sm text-[#6B7280]">{FAQS.length} answers across the main app functions</p></div><AppSelect value={category} onChange={e => setCategory(e.target.value)} className="min-h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#374151]">{categories.map(item => <option key={item}>{item}</option>)}</AppSelect></div>
          </div>
          <div className="divide-y divide-[#E5E7EB]">
            {filteredFaqs.map(({ faq, index }) => <div key={index}><button type="button" onClick={() => setActiveFaq(activeFaq === index ? null : index)} aria-expanded={activeFaq === index} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#F9FAFB] sm:px-6"><span className="min-w-0"><span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">{faq[0]}</span><span className="text-sm font-medium text-[#111827]">{faq[1]}</span></span>{activeFaq === index ? <ChevronUp className="h-4 w-4 shrink-0 text-[#6B7280]" /> : <ChevronDown className="h-4 w-4 shrink-0 text-[#6B7280]" />}</button>{activeFaq === index && <div className="px-5 pb-5 sm:px-6"><p className="max-w-4xl rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-sm leading-6 text-[#4B5563]">{faq[2]}</p></div>}</div>)}
            {filteredFaqs.length === 0 && <p className="p-6 text-sm text-[#6B7280]">No questions match. Try another search or choose All topics.</p>}
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-semibold text-[#111827]">Still need help?</h2><p className="mt-1 max-w-xl text-sm leading-6 text-[#6B7280]">Contact support with the page, time, account mode and a non-sensitive reference so the team can investigate.</p></div>
          <Link href="/contact" className={cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#111827] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#273449]")}>Contact support <MessageCircle className="h-4 w-4" /></Link>
        </section>
      </div>
    </div>
  );

  if (loading) return <LoadingOverlay />;

  return user ? (
    <AuthedLayout title="Help Centre" subtitle="Guides, answers and support for your Varban account">{content}</AuthedLayout>
  ) : content;
}
