import { HowTradingWorks, RiskWarningBlock } from "@/components/marketing/InfoBlocks";
import { CompanyInfoBlock } from "@/components/marketing/CompanyInfoBlock";
import Link from "next/link";
import Image from "next/image";
import placeholderImages from "@/app/lib/placeholder-images.json";
import { Metadata } from 'next';
import LocalizedText from "@/components/marketing/LocalizedText";

/**
 * @fileOverview Infrastructure Overview and System Reliability.
 * SEO Metadata for technology and performance search terms.
 */

export const metadata: Metadata = {
  title: "Technology & Infrastructure | Performance Architecture",
  description: "Explore the low-latency infrastructure powering Skydale Global Market. See how our execution engine, price aggregation and data infrastructure work.",
  alternates: {
    canonical: '/technology',
  },
};

export default function TechnologyArchitecturePage() {
  const techPillars = [
    { titleKey: "fastExecutionTitle", textKey: "fastExecutionText" },
    { titleKey: "reliablePricingTitle", textKey: "reliablePricingText" },
    { titleKey: "dataProtectionTitle", textKey: "dataProtectionText" },
    { titleKey: "accuracyChecksTitle", textKey: "accuracyChecksText" }
  ];

  return (
    <div className="bg-[#F8F4EF] min-h-screen py-16 text-[#191719]">
      <div className="max-w-4xl auto px-4 sm:px-6 lg:px-8">

        {/* Page Header */}
        <div className="border-b border-[#E7E3E0] pb-8 mb-12">
          <span className="text-[10px] font-bold text-[#777477] uppercase tracking-[0.2em] block mb-2"><LocalizedText copyKey="platformInfrastructure" /></span>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight font-display">
            <LocalizedText copyKey="technologyReliability" />
          </h1>
          <p className="text-sm text-[#777477] mt-4 leading-relaxed max-w-2xl">
            <LocalizedText copyKey="technologyIntro" />
          </p>
        </div>

        {/* MT5 Integrated Image Section */}
        <div className="mb-16 relative aspect-video bg-[#191719] border border-[#E7E3E0] shadow-2xl overflow-hidden group">
          <Image
            src={placeholderImages.mt5_hero.url}
            alt="Skydale Global Market trading platform showing charts and account tools"
            fill
            className="object-cover opacity-60 transition-transform duration-[2000ms] group-hover:scale-110"
            data-ai-hint={placeholderImages.mt5_hero.hint}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
          <div className="absolute bottom-8 left-8">
             <span className="text-[10px] font-bold text-[#F36B0B] uppercase tracking-[0.4em] block mb-1"><LocalizedText copyKey="webTerminal" /></span>
             <h3 className="text-xl font-bold text-white uppercase tracking-tight"><LocalizedText copyKey="chartsOrderWallet" /></h3>
          </div>
        </div>

        {/* Core Content - Reduced Containers */}
        <div className="space-y-16">
          <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-4">
              <h2 className="text-xs font-bold uppercase tracking-widest text-[#F36B0B]"><LocalizedText copyKey="ourApproach" /></h2>
            </div>
            <div className="md:col-span-8 text-sm text-[#333333] leading-relaxed space-y-6">
              <p>
                <LocalizedText copyKey="technologyApproach1" />
              </p>
              <p>
                <LocalizedText copyKey="technologyApproach2" />
              </p>
            </div>
          </section>

          {/* Pillars List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-12 pt-12 border-t border-[#E7E3E0]">
            {techPillars.map((pillar, i) => (
              <div key={i} className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider border-l-2 border-[#F36B0B] pl-4">
                  <LocalizedText copyKey={pillar.titleKey} />
                </h3>
                <p className="text-xs text-[#777477] leading-relaxed pl-4">
                  <LocalizedText copyKey={pillar.textKey} />
                </p>
              </div>
            ))}
          </div>

          {/* Security Notice */}
          <div className="bg-white border border-[#E7E3E0] p-8 md:p-12 space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#191719]"><LocalizedText copyKey="systemIntegrity" /></h4>
            <p className="text-xs text-[#777477] leading-relaxed">
              <LocalizedText copyKey="integrityText" />
            </p>
            <div className="pt-4 border-t border-[#F8F4EF] flex flex-col sm:flex-row gap-4">
              <Link href="/register" className="btn-institutional-primary">
                Open Your Account
              </Link>
              <Link href="/help" className="btn-institutional-secondary text-center">
                Learn More
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-16 space-y-8">
          <HowTradingWorks />
          <RiskWarningBlock />
          <CompanyInfoBlock />
        </div>

        {/* Bottom Footer Notice */}
        <div className="mt-20 pt-8 border-t border-[#E7E3E0] text-center">
          <p className="text-[10px] text-[#777477] uppercase tracking-widest font-bold">
            Varban Markets Ltd &bull; Seychelles
          </p>
        </div>

      </div>
    </div>
  );
}
