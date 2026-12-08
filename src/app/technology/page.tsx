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
  description: "Explore the low-latency infrastructure powering Varban Markets. See how our execution engine, price aggregation and data infrastructure work.",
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
    <div className="bg-[#F7F7F5] min-h-screen py-16 text-[#0A0A0A]">
      <div className="max-w-4xl auto px-4 sm:px-6 lg:px-8">
        
        {/* Page Header */}
        <div className="border-b border-[#E4E4E4] pb-8 mb-12">
          <span className="text-[10px] font-bold text-[#6B7280] uppercase tracking-[0.2em] block mb-2"><LocalizedText copyKey="platformInfrastructure" /></span>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight font-display">
            <LocalizedText copyKey="technologyReliability" />
          </h1>
          <p className="text-sm text-[#6B7280] mt-4 leading-relaxed max-w-2xl">
            <LocalizedText copyKey="technologyIntro" />
          </p>
        </div>

        {/* MT5 Integrated Image Section */}
        <div className="mb-16 relative aspect-video bg-[#0A0A0A] border border-[#E4E4E4] shadow-2xl overflow-hidden group">
          <Image 
            src={placeholderImages.mt5_hero.url} 
            alt="Varban Markets trading platform showing charts and account tools" 
            fill 
            className="object-cover opacity-60 transition-transform duration-[2000ms] group-hover:scale-110"
            data-ai-hint={placeholderImages.mt5_hero.hint}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
          <div className="absolute bottom-8 left-8">
             <span className="text-[10px] font-bold text-[#0055FF] uppercase tracking-[0.4em] block mb-1"><LocalizedText copyKey="webTerminal" /></span>
             <h3 className="text-xl font-bold text-white uppercase tracking-tight"><LocalizedText copyKey="chartsOrderWallet" /></h3>
          </div>
        </div>

        {/* Core Content - Reduced Containers */}
        <div className="space-y-16">
          <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-4">
              <h2 className="text-xs font-bold uppercase tracking-widest text-[#0055FF]"><LocalizedText copyKey="ourApproach" /></h2>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-12 pt-12 border-t border-[#E4E4E4]">
            {techPillars.map((pillar, i) => (
              <div key={i} className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider border-l-2 border-[#0055FF] pl-4">
                  <LocalizedText copyKey={pillar.titleKey} />
                </h3>
                <p className="text-xs text-[#6B7280] leading-relaxed pl-4">
                  <LocalizedText copyKey={pillar.textKey} />
                </p>
              </div>
            ))}
          </div>

          {/* Security Notice */}
          <div className="bg-white border border-[#E4E4E4] p-8 md:p-12 space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#0A0A0A]"><LocalizedText copyKey="systemIntegrity" /></h4>
            <p className="text-xs text-[#6B7280] leading-relaxed">
              <LocalizedText copyKey="integrityText" />
            </p>
            <div className="pt-4 border-t border-[#F7F7F5] flex flex-col sm:flex-row gap-4">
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
        <div className="mt-20 pt-8 border-t border-[#E4E4E4] text-center">
          <p className="text-[10px] text-[#6B7280] uppercase tracking-widest font-bold">
            Varban Markets Ltd &bull; Seychelles
          </p>
        </div>

      </div>
    </div>
  );
}
