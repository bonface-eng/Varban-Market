
import Link from "next/link";
import { Sliders, Zap, Award, ArrowLeft } from "lucide-react";

/**
 * @fileOverview Order Execution Policy Page.
 * Technical benchmarks and settlement rules with institutional design.
 */

export default function OrderExecutionPage() {
  const navTabs = [
    { label: "Terms of Service", href: "/terms", active: false },
    { label: "Privacy Policy", href: "/terms/privacy", active: false },
    { label: "Risk Disclosure", href: "/terms/risk-disclosure", active: false },
    { label: "AML & KYC Policy", href: "/terms/aml-kyc", active: false },
    { label: "Order Execution", href: "/terms/order-execution", active: true },
  ];

  return (
    <div className="bg-[#F8F4EF] min-h-screen py-12 text-[#191719]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">

        <div className="border-b border-[#E7E3E0] pb-8 mb-8">
          <div className="text-[10px] font-bold text-[#F36B0B] uppercase tracking-widest mb-2">
            Legal Suite &mdash; Page 5 of 8
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#191719]">
            Order Execution Policy
          </h1>
          <p className="text-xs text-[#777477] mt-3 leading-relaxed max-w-3xl">
            This policy outlines Skydale Global Market' execution standards, pricing latency benchmarks, payout calculations, and promotional turnover rules.
          </p>
        </div>

        <div className="flex overflow-x-auto no-scrollbar space-x-2 border-b border-[#E7E3E0] pb-4 mb-10 sticky top-0 bg-[#F8F4EF] z-10">
          {navTabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors border ${
                tab.active
                  ? "bg-[#191719] text-white border-[#191719]"
                  : "bg-white text-[#777477] border-[#E7E3E0] hover:bg-[#F8F4EF] hover:text-[#191719]"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        <div className="bg-white border border-[#E7E3E0] p-8 md:p-12 space-y-10 shadow-sm text-xs leading-relaxed text-[#333333]">

          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2 flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#F36B0B]" />
              1. Best Execution & Latency
            </h2>
            <p>
              Skydale Global Market executes option contracts at the exact tick price received from our liquidity aggregator at the millisecond timestamp of receipt. Average order transmission latency is under 45ms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#F36B0B]" />
              2. Early Option Cashout
            </h2>
            <p>
              Clients may elect to cash out an active option contract prior to its expiration timestamp. Early cashout returns a standardized partial payout of 35% of the initial stake, forfeiting remaining prospective profit in exchange for early capital liberation.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2 flex items-center gap-2">
              <Award className="w-4 h-4 text-[#F36B0B]" />
              3. Promotional Credits & Turnover
            </h2>
            <p>
              Deposit match bonuses or promotional credits provided by Skydale Global Market are subject to a minimum trading turnover volume requirement of 30x the bonus amount before bonus funds become eligible for withdrawal.
            </p>
          </section>

          <div className="p-6 border-l-4 border-[#F36B0B] bg-[#F8F4EF]">
             <p className="text-[10px] font-bold text-[#777477] uppercase tracking-widest leading-relaxed">
               "Skydale Global Market operates on a zero-asymmetric-slippage model. All execution results are verified against the raw liquidity feed timestamped at source."
             </p>
          </div>

          <div className="pt-8 border-t border-[#E7E3E0] flex justify-between items-center text-xs">
            <Link href="/terms/aml-kyc" className="font-bold text-[#777477] hover:text-[#191719]">
              Back: Identity Rules
            </Link>
            <Link href="/terms/fees" className="px-6 py-2 bg-[#F36B0B] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#191719] transition-colors">
              Next: Fees & Charges
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
