import Link from "next/link";
import Image from "next/image";
import placeholderImages from "@/app/lib/placeholder-images.json";
import { CompanyInfoBlock } from "@/components/marketing/CompanyInfoBlock";
import LocalizedText from "@/components/marketing/LocalizedText";
import { Shield, Cpu, Database, Zap, Globe, Users, Target, Award, ArrowRight } from "lucide-react";

/**
 * @fileOverview Institutional About Suite Overview.
 * Updated with SEO metadata for search result sitelinks.
 */

export const metadata = {
  title: "About Skydale Global Market | Institutional Profile",
  description: "Learn about Skydale Global Market, a company registered in Seychelles and our mission to make high-speed derivative trading accessible.",
  alternates: {
    canonical: '/about',
  },
};

export default function AboutOverviewPage() {
  const navTabs = [
    { labelKey: "companyOverview", href: "/about", active: true },
    { labelKey: "registrationSecurity", href: "/about/licenses", active: false },
    { labelKey: "careersCulture", href: "/about/careers", active: false },
    { labelKey: "pressNews", href: "/about/press", active: false },
    { labelKey: "contactSupport", href: "/about/contact", active: false },
  ];

  const executiveTeam = [
    { name: "Victor Varban", roleKey: "ceoRole", bioKey: "ceoBio" },
    { name: "Elena Rostova", roleKey: "ctoRole", bioKey: "ctoBio" },
    { name: "Marcus Chen", roleKey: "complianceRole", bioKey: "complianceBio" },
    { name: "Sophia Al-Mansoor", roleKey: "productRole", bioKey: "productBio" },
  ];

  return (
    <div className="bg-[#F8F4EF] min-h-screen py-12 text-[#191719]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Page Header */}
        <div className="border-b border-[#E7E3E0] pb-8 mb-8">
          <div className="flex items-center space-x-2 text-[10px] font-bold text-[#F36B0B] uppercase tracking-widest mb-2">
            <Globe className="w-4 h-4" />
            <span><LocalizedText copyKey="aboutSuite1" /></span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#191719]">
            About Skydale Global Market
          </h1>
          <p className="text-xs text-[#777477] mt-3 leading-relaxed max-w-3xl">
            <LocalizedText copyKey="aboutIntro" />
          </p>
        </div>

        {/* About Suite Sub-Navigation */}
        <div className="flex overflow-x-auto no-scrollbar space-x-2 border-b border-[#E7E3E0] pb-4 mb-10">
          {navTabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-colors border ${
                tab.active
                  ? "bg-[#191719] text-white border-[#191719]"
                  : "bg-white text-[#777477] border-[#E7E3E0] hover:bg-[#F8F4EF] hover:text-[#191719]"
              }`}
            >
              <LocalizedText copyKey={tab.labelKey} />
            </Link>
          ))}
        </div>

        {/* Hero Banner Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white border border-[#E7E3E0] p-6 space-y-2">
            <span className="text-2xl md:text-3xl font-mono font-bold text-[#F36B0B]">$1.4B+</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#191719] block"><LocalizedText copyKey="monthlyVolumeProcessed" /></span>
            <p className="text-[11px] text-[#777477]"><LocalizedText copyKey="monthlyVolumeDesc" /></p>
          </div>
          <div className="bg-white border border-[#E7E3E0] p-6 space-y-2">
            <span className="text-2xl md:text-3xl font-mono font-bold text-[#F36B0B]">140+</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#191719] block"><LocalizedText copyKey="countriesSupported" /></span>
            <p className="text-[11px] text-[#777477]"><LocalizedText copyKey="countriesSupportedDesc" /></p>
          </div>
          <div className="bg-white border border-[#E7E3E0] p-6 space-y-2">
            <span className="text-2xl md:text-3xl font-mono font-bold text-[#191719]">&lt;45ms</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#191719] block"><LocalizedText copyKey="averageExecutionSpeed" /></span>
            <p className="text-[11px] text-[#777477]"><LocalizedText copyKey="averageExecutionDesc" /></p>
          </div>
        </div>

        <div className="relative w-full aspect-[16/7] mb-12 overflow-hidden border border-[#E7E3E0]">
          <Image src={placeholderImages.company_profile.url} alt="Corporate leadership meeting" fill sizes="(max-width: 768px) 100vw, 960px" className="object-cover" />
        </div>

        {/* Vision & Mission */}
        <div className="bg-white border border-[#E7E3E0] p-8 md:p-12 space-y-8 mb-12 shadow-sm">
          <div className="border-b border-[#E7E3E0] pb-6">
            <span className="text-[10px] font-bold text-[#F36B0B] uppercase tracking-widest block mb-1"><LocalizedText copyKey="corePurpose" /></span>
            <h2 className="text-xl font-bold uppercase tracking-tight text-[#191719]"><LocalizedText copyKey="derivativesTitle" /></h2>
            <p className="text-xs text-[#777477] mt-3 leading-relaxed">
              <LocalizedText copyKey="purposeBody" />
            </p>
          </div>

          {/* Executive Leadership Grid */}
          <div>
            <span className="text-[10px] font-bold text-[#191719] uppercase tracking-widest block mb-4"><LocalizedText copyKey="executiveLeadership" /></span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {executiveTeam.map((member, idx) => (
                <div key={idx} className="p-5 border border-[#E7E3E0] bg-[#F8F4EF] space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#191719]">{member.name}</h3>
                  <span className="text-[10px] font-mono font-bold text-[#F36B0B] block"><LocalizedText copyKey={member.roleKey} /></span>
                  <p className="text-[11px] text-[#777477] leading-relaxed"><LocalizedText copyKey={member.bioKey} /></p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mb-12">
          <CompanyInfoBlock />
        </div>

        {/* Footer Navigation Switcher */}
        <div className="flex justify-between items-center text-xs">
          <span className="text-[#777477]"><LocalizedText copyKey="aboutPageOneOfFive" /></span>
          <Link href="/about/licenses" className="font-bold text-[#F36B0B] hover:underline flex items-center gap-1">
            <span><LocalizedText copyKey="nextRegistrationSecurity" /></span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

      </div>
    </div>
  );
}
