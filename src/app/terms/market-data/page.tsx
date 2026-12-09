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
    <div className="bg-[#F0F8F2] min-h-screen py-12 text-[#172B45]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="border-b border-[#DDE8DF] pb-8 mb-8">
          <div className="text-[10px] font-bold text-[#35B83A] uppercase tracking-widest mb-2">
            Legal Suite &mdash; Page 8 of 8
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#172B45]">
            Market Data
          </h1>
          <p className="text-xs text-[#788596] mt-3 leading-relaxed max-w-3xl">
            This page explains where our pricing comes from and the rules for using that information.
          </p>
        </div>

        <div className="flex overflow-x-auto no-scrollbar space-x-2 border-b border-[#DDE8DF] pb-4 mb-10 sticky top-0 bg-[#F0F8F2] z-10">
          {navTabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors border ${
                tab.active
                  ? "bg-[#172B45] text-white border-[#172B45]"
                  : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F0F8F2] hover:text-[#172B45]"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        <div className="bg-white border border-[#DDE8DF] p-8 md:p-12 space-y-12 shadow-sm text-xs leading-relaxed text-[#333333]">
          
          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">
              1. Where the Prices Come From
            </h2>
            <p>
              Our market prices come from global providers and exchanges. While we aim for perfect accuracy, we cannot guarantee that the data is always complete or correct at every moment.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">
              2. Prices May Change Instantly
            </h2>
            <p>
              The prices you see on the screen can change in a fraction of a second. Data may be delayed or corrected by the providers at any time.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">
              3. No Scraping or Copying
            </h2>
            <p>
              The price information is only for your personal use while trading on our platform. You are not allowed to copy, scrape, or share this data with other companies or websites.
            </p>
          </section>

          <div className="p-6 border-l-4 border-[#35B83A] bg-[#F0F8F2]">
            <p className="text-[10px] text-[#788596] font-bold uppercase">
              "Market data is provided as-is and as-available."
            </p>
          </div>

          <div className="pt-8 border-t border-[#DDE8DF] flex justify-between items-center text-xs">
            <Link href="/terms/complaints" className="font-bold text-[#788596] hover:text-[#172B45]">
              Back: Complaints
            </Link>
            <Link href="/terms" className="font-bold text-[#35B83A] hover:underline">
              Return to General Terms
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
