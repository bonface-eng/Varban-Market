import Link from "next/link";

export default function TradingRulesPage() {
  const navTabs = [
    { label: "Terms of Service", href: "/terms", active: false },
    { label: "Privacy Policy", href: "/terms/privacy", active: false },
    { label: "Risk Warning", href: "/terms/risk-disclosure", active: false },
    { label: "Identity Rules", href: "/terms/aml-kyc", active: false },
    { label: "Trading Rules", href: "/terms/trading-rules", active: true },
    { label: "Fees & Charges", href: "/terms/fees", active: false },
    { label: "Complaints", href: "/terms/complaints", active: false },
    { label: "Market Data", href: "/terms/market-data", active: false },
  ];

  return (
    <div className="bg-[#F8F4EF] min-h-screen py-12 text-[#191719]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">

        <div className="border-b border-[#E7E3E0] pb-8 mb-8">
          <div className="text-[10px] font-bold text-[#F36B0B] uppercase tracking-widest mb-2">
            Legal Suite &mdash; Page 5 of 8
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#191719]">
            Trading Rules
          </h1>
          <p className="text-xs text-[#777477] mt-3 leading-relaxed max-w-3xl">
            This document explains how trades are opened, prices are set, and results are determined on our system.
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

        <div className="bg-white border border-[#E7E3E0] p-8 md:p-12 space-y-12 shadow-sm text-xs leading-relaxed text-[#333333]">

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2">
              1. Execution Standard
            </h2>
            <p>
              We execute trades at the exact price we receive from our market data providers. The time it takes for your trade to be placed is usually under 45 milliseconds.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2">
              2. Trade Results
            </h2>
            <p>
              Results are determined at the exact second your trade expires. For "Higher" trades, you win if the price at the end is higher than the entry price. For "Lower" trades, you win if the price at the end is lower than the entry price.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2">
              3. Closing Trades Early
            </h2>
            <p>
              You can choose to close some trades before they naturally expire. If you close a trade early, you will receive a fixed payout of 35% of your initial amount, regardless of the current market price.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2">
              4. Errors and Cancellations
            </h2>
            <p>
              If there is a severe system error, price feed failure, or internet outage, we reserve the right to cancel affected trades and return 100% of your money to your balance.
            </p>
          </section>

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
