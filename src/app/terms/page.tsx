import Link from "next/link";

export default function TermsPage() {
  const navTabs = [
    { label: "Terms of Service", href: "/terms", active: true },
    { label: "Privacy Policy", href: "/terms/privacy", active: false },
    { label: "Risk Warning", href: "/terms/risk-disclosure", active: false },
    { label: "Identity Rules", href: "/terms/aml-kyc", active: false },
    { label: "Trading Rules", href: "/terms/trading-rules", active: false },
    { label: "Fees & Charges", href: "/terms/fees", active: false },
    { label: "Complaints", href: "/terms/complaints", active: false },
    { label: "Market Data", href: "/terms/market-data", active: false },
  ];

  return (
    <div className="bg-[#F0F8F2] min-h-screen py-12 text-[#172B45]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="border-b border-[#DDE8DF] pb-8 mb-8">
          <div className="text-[10px] font-bold text-[#35B83A] uppercase tracking-widest mb-2">
            Legal Suite &mdash; Page 1 of 8
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#172B45]">
            Terms of Service
          </h1>
          <p className="text-xs text-[#788596] mt-3 leading-relaxed max-w-3xl font-mono uppercase">
            Operated by Varban Markets Ltd. Â· Effective 18 November 2026 Â· Governing law: Seychelles, subject to mandatory local consumer protections.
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
          
          <section className="border-l-4 border-[#C43D3D] pl-6 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-widest text-[#C43D3D]">
              1. Important Risk Warning
            </h2>
            <p className="font-bold text-[#172B45] uppercase leading-relaxed">
              Trading financial markets involves significant risk. You may lose some or all of the money you commit to trading. Varban Markets does not guarantee profits or uninterrupted access to market data.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">
              2. Our Services
            </h2>
            <p>
              Varban Markets provides online account services and trading-related features through its website and applications. The Platform may include practice environments, market information, trading tools and payment or withdrawal features where those services are enabled for your account and location. Product-specific rules and disclosures shown in the Platform also apply. Nothing in these Terms represents a promise that a particular feature, instrument, payment method or market will always be available.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">
              3. Who Can Trade
            </h2>
            <p>
              You must be at least 18 years old and legally capable of entering into a binding agreement. You must provide accurate, current information and must not register from a jurisdiction where the Platform or the relevant service is prohibited or restricted. We may decline, limit or discontinue access where required by law, sanctions, regulatory obligations, risk controls or our published eligibility rules. You are responsible for checking that use of the Platform is lawful where you live.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">
              4. Electronic Agreements
            </h2>
            <p>
              When you register, you must actively confirm your acceptance of the applicable legal documents. The documents are available through direct links, and opening or scrolling through them is not tracked. We record the version accepted, the account identity and the time of acceptance. Electronic notices, confirmations and records may be used as evidence of your agreement, subject to applicable law. If you do not agree, do not create or use an account.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">
              5. Account Security
            </h2>
            <p>
              You must keep your password, devices, authentication methods and recovery details secure. Notify us promptly if you suspect unauthorized access. You are responsible for activity carried out using your credentials unless applicable law provides otherwise or we determine that the activity resulted from a security failure for which we are responsible. We may require additional identity checks or authentication before sensitive actions, including account changes and withdrawals.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">
              6. Responsibility for Losses
            </h2>
            <p>
              You make your own decisions when using trading features. To the extent permitted by law, we are not liable for indirect or consequential losses, loss of opportunity, or losses caused by events outside our reasonable control. Nothing in these Terms excludes liability that cannot lawfully be excluded, including liability for fraud, wilful misconduct or other non-excludable obligations.
            </p>
          </section>


          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">7. Orders, Trading and Practice Accounts</h2>
            <p>Trading features may involve leveraged, derivative or synthetic products and can result in rapid losses. Prices, execution, settlement, payouts, expiry rules and early-close availability are governed by the relevant instrument information and Trading Rules displayed when you place an order. A displayed quote is not a guarantee that an order will be accepted or filled at that price. Practice or demo balances are simulated, have no cash value and cannot be withdrawn.</p>
          </section>
          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">8. Deposits, Withdrawals and Fees</h2>
            <p>Payment methods, currencies, minimums, processing times and charges are shown in the Platform or the applicable Fees &amp; Charges page. A payment instruction is not proof that funds have cleared. We may delay, reject or review a transaction where a provider, bank, blockchain network, security check or legal obligation requires it. Withdrawals may be subject to identity verification, source-of-funds checks, fraud screening and payment-provider limits. We do not promise a fixed processing time where a third-party provider is involved.</p>
          </section>
          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">9. Identity Checks and Account Restrictions</h2>
            <p>We may request identity, address, payment ownership or other supporting information to meet legal, security and risk-management requirements. We may restrict deposits, trading, transfers or withdrawals while checks are pending or where we reasonably suspect fraud, unauthorized use, sanctions exposure, a breach of these Terms or unlawful activity. Restrictions will be applied in accordance with applicable law and our Identity &amp; KYC Rules.</p>
          </section>
          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">10. Service Availability and Changes</h2>
            <p>We may maintain, update, suspend or discontinue features for security, operational, provider, market or legal reasons. We will take reasonable steps to communicate material changes where appropriate. We do not guarantee uninterrupted access, error-free operation or continuous availability of any market or payment service.</p>
          </section>
          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">11. Privacy and Personal Information</h2>
            <p>Our Privacy Policy explains what personal information we collect, why we use it, how it is protected, when it may be shared and the rights available to you. By using the Platform, you acknowledge that your information will be handled as described in that policy and as permitted or required by law.</p>
          </section>
          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#172B45] border-b border-[#DDE8DF] pb-2">12. Complaints, Updates and Governing Law</h2>
            <p>Please use the Complaints Procedure page to raise a concern. We may update these Terms to reflect changes to the Platform, services, law or risk controls. The current version and effective date will be published here; material changes may require renewed acceptance before you continue using affected services. These Terms are governed by the laws of Seychelles, without limiting mandatory rights or protections that apply in your country of residence.</p>
          </section>
          <div className="pt-10 border-t border-[#DDE8DF] flex flex-col md:flex-row justify-between items-center gap-6">
            <div>
              <span className="text-[10px] font-bold uppercase text-[#172B45] block">Governing Law</span>
              <span className="text-[9px] text-[#788596] uppercase tracking-widest">Seychelles law Â· mandatory local rights preserved</span>
            </div>
            <Link href="/terms/privacy" className="px-8 py-3 bg-[#35B83A] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#172B45] transition-colors border border-[#35B83A]">
              Next: Privacy Policy
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
