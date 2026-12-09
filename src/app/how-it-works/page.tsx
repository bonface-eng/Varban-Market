import Link from "next/link";
import { Metadata } from 'next';
import { WhatIsVarban, HowTradingWorks, FeesSummary, RiskWarningBlock, InfoCtas } from "@/components/marketing/InfoBlocks";
import { CompanyInfoBlock } from "@/components/marketing/CompanyInfoBlock";
import LocalizedText from "@/components/marketing/LocalizedText";

/**
 * @fileOverview Educational Roadmap of the Trading Lifecycle.
 * SEO Metadata for instructional search results.
 */

export const metadata: Metadata = {
  title: "How It Works | Trading Lifecycle Guide",
  description: "Learn the step-by-step process of trading on Varban Markets. From account registration and wallet funding to automated trade settlement.",
  alternates: {
    canonical: '/how-it-works',
  },
};

export default function HowItWorksPage() {
  const steps = [
    { num: "01", titleKey: "step1Title", textKey: "step1Text" },
    { num: "02", titleKey: "step2Title", textKey: "step2Text" },
    { num: "03", titleKey: "step3Title", textKey: "step3Text" },
    { num: "04", titleKey: "step4Title", textKey: "step4Text" },
    { num: "05", titleKey: "step5Title", textKey: "step5Text" },
    { num: "06", titleKey: "step6Title", textKey: "step6Text" },
    { num: "07", titleKey: "step7Title", textKey: "step7Text" }
  ];

  return (
    <div className="bg-[#F0F8F2] min-h-screen py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="border-b border-[#DDE8DF] pb-6 mb-12">
          <span className="text-[10px] font-bold text-[#788596] uppercase tracking-widest block mb-2"><LocalizedText copyKey="process" /></span>
          <h1 className="text-3xl font-bold uppercase tracking-tight text-[#172B45] font-display"><LocalizedText copyKey="howItWorksTitle" /></h1>
          <p className="text-sm text-[#788596] mt-2">
            <LocalizedText copyKey="howItWorksIntro" />
          </p>
        </div>

        <div className="space-y-8">
          {steps.map((step) => (
            <div key={step.num} className="bg-white border border-[#DDE8DF] p-6 flex flex-col sm:flex-row items-start gap-4">
              <span className="text-sm font-mono font-bold bg-[#172B45] text-white px-2 py-1 shrink-0">
                {step.num}
              </span>
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#172B45] mb-1">
                  <LocalizedText copyKey={step.titleKey} />
                </h3>
                <p className="text-xs text-[#788596] leading-relaxed">
                  <LocalizedText copyKey={step.textKey} />
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 space-y-8">
          <WhatIsVarban />
          <HowTradingWorks />
          <FeesSummary />
          <RiskWarningBlock />
          <CompanyInfoBlock />
        </div>

        <div className="bg-white border border-[#DDE8DF] p-8 text-center mt-12 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#172B45]"><LocalizedText copyKey="readyToStartTrading" /></h4>
          <p className="text-xs text-[#788596] max-w-md mx-auto">
            <LocalizedText copyKey="howWorksCTAIntro" />
          </p>
          <InfoCtas className="justify-center pt-2" />
        </div>

      </div>
    </div>
  );
}
