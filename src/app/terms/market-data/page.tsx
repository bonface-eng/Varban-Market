import Link from "next/link";

export default function MarketDataTermsPage() {
  const navTabs = [
    { label: "Terms of Service", href: "/terms", active: false },
    { label: "Privacy Policy", href: "/terms/privacy", active: false },
    { label: "Risk Warning", href: "/terms/risk-disclosure", active: false },
    { label: "Identity Rules", href: "/terms/aml-kyc", active: false },
    { label: "Trading Rules", href: "/terms/trading-rules", active: false },
    { label: "Fees & Charges", href: "/terms/fees", active: false },
    { label: "Complaints", href: "/terms/complaints", active: false },
    { label: "Market Data", href: "/terms/market-data", active: true },
  ];

  return (
    <div className="bg-[#F8F4EF] min-h-screen py-12 text-[#191719]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">

        <div className="border-b border-[#E7E3E0] pb-8 mb-8">
          <div className="text-[10px] font-bold text-[#F36B0B] uppercase tracking-widest mb-2">
            Legal Suite &mdash; Page 8 of 8
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#191719]">
            Market Data
          </h1>
          <p className="text-xs text-[#777477] mt-3 leading-relaxed max-w-3xl">
            This page explains where our pricing comes from and the rules for using that information.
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
              1. Where the Prices Come From
            </h2>
            <p>
              Our market prices come from global providers and exchanges. While we aim for perfect accuracy, we cannot guarantee that the data is always complete or correct at every moment.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2">
              2. Prices May Change Instantly
            </h2>
            <p>
              The prices you see on the screen can change in a fraction of a second. Data may be delayed or corrected by the providers at any time.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#191719] border-b border-[#E7E3E0] pb-2">
              3. No Scraping or Copying
            </h2>
            <p>
              The price information is only for your personal use while trading on our platform. You are not allowed to copy, scrape, or share this data with other companies or websites.
            </p>
          </section>

          <div className="p-6 border-l-4 border-[#F36B0B] bg-[#F8F4EF]">
            <p className="text-[10px] text-[#777477] font-bold uppercase">
              "Market data is provided as-is and as-available."
            </p>
          </div>

          <div className="pt-8 border-t border-[#E7E3E0] flex justify-between items-center text-xs">
            <Link href="/terms/complaints" className="font-bold text-[#777477] hover:text-[#191719]">
              Back: Complaints
            </Link>
            <Link href="/terms" className="font-bold text-[#F36B0B] hover:underline">
              Return to General Terms
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
