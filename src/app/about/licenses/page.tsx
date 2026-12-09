import Link from "next/link";
import { CompanyInfoBlock } from "@/components/marketing/CompanyInfoBlock";
import LocalizedText from "@/components/marketing/LocalizedText";
import { CertificatesSection } from "@/components/marketing/CertificatesSection";
import { ShieldCheck, Lock, Database, FileCheck, CheckCircle2, ArrowRight, ArrowLeft, Award, Landmark, FileText } from "lucide-react";

export default function AboutLicensesPage() {
  const navTabs = [
    { labelKey: "companyOverview", href: "/about", active: false },
    { labelKey: "registrationSecurity", href: "/about/licenses", active: true },
    { labelKey: "careersCulture", href: "/about/careers", active: false },
    { labelKey: "pressNews", href: "/about/press", active: false },
    { labelKey: "contactSupport", href: "/about/contact", active: false },
  ];

  return (
    <div className="bg-[#F0F8F2] min-h-screen py-12 text-[#172B45]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Page Header */}
        <div className="border-b border-[#DDE8DF] pb-8 mb-8">
          <div className="flex items-center space-x-2 text-[10px] font-bold text-[#35B83A] uppercase tracking-widest mb-2">
            <ShieldCheck className="w-4 h-4" />
            <span><LocalizedText copyKey="licenseSuite" /></span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#172B45]">
            <LocalizedText copyKey="licenseTitle" />
          </h1>
          <p className="text-xs text-[#788596] mt-3 leading-relaxed max-w-3xl">
            <LocalizedText copyKey="licenseIntro" />
          </p>
        </div>

        {/* About Suite Sub-Navigation */}
        <div className="flex overflow-x-auto no-scrollbar space-x-2 border-b border-[#DDE8DF] pb-4 mb-10">
          {navTabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-colors border ${
                tab.active
                  ? "bg-[#172B45] text-white border-[#172B45]"
                  : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F0F8F2] hover:text-[#172B45]"
              }`}
            >
              <LocalizedText copyKey={tab.labelKey} />
            </Link>
          ))}
        </div>

        {/* Active Licenses Icons Block */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
           <div className="bg-white border border-[#DDE8DF] p-6 flex items-center gap-4 shadow-sm">
              <Award className="w-8 h-8 text-[#35B83A]" />
              <div>
                 <span className="text-[9px] font-bold uppercase text-[#788596] block"><LocalizedText copyKey="regulatorLabel" /></span>
                 <span className="text-[11px] font-bold text-[#172B45] uppercase tracking-tight">Seychelles FSA</span>
              </div>
           </div>
           <div className="bg-white border border-[#DDE8DF] p-6 flex items-center gap-4 shadow-sm">
              <Landmark className="w-8 h-8 text-[#35B83A]" />
              <div>
                 <span className="text-[9px] font-bold uppercase text-[#788596] block"><LocalizedText copyKey="registrationLabel" /></span>
                 <span className="text-[11px] font-bold text-[#172B45] uppercase tracking-tight">VASP/2026/089</span>
              </div>
           </div>
           <div className="bg-white border border-[#DDE8DF] p-6 flex items-center gap-4 shadow-sm">
              <FileText className="w-8 h-8 text-[#35B83A]" />
              <div>
                 <span className="text-[9px] font-bold uppercase text-[#788596] block"><LocalizedText copyKey="dataProtectionLabel" /></span>
                 <span className="text-[11px] font-bold text-[#35B83A] uppercase tracking-tight">DP-SC-842</span>
              </div>
           </div>
        </div>

        {/* Company registration and published certificates */}
        <div className="space-y-8 mb-12">
          <CompanyInfoBlock />
          <CertificatesSection />
        </div>

        {/* Security Infrastructure Pillars */}
        <div className="bg-white border border-[#DDE8DF] p-8 md:p-12 space-y-8 mb-12 shadow-sm">
          <div>
            <span className="text-[10px] font-bold text-[#35B83A] uppercase tracking-widest block mb-1"><LocalizedText copyKey="capitalProtection" /></span>
            <h2 className="text-xl font-bold uppercase tracking-tight text-[#172B45]"><LocalizedText copyKey="securityStandards" /></h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 border border-[#DDE8DF] bg-[#F0F8F2] space-y-3">
              <Lock className="w-5 h-5 text-[#35B83A]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]"><LocalizedText copyKey="segregatedAccounts" /></h3>
              <p className="text-xs text-[#788596] leading-relaxed">
                <LocalizedText copyKey="segregatedDesc" />
              </p>
            </div>

            <div className="p-6 border border-[#DDE8DF] bg-[#F0F8F2] space-y-3">
              <Database className="w-5 h-5 text-[#35B83A]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]"><LocalizedText copyKey="multiSig" /></h3>
              <p className="text-xs text-[#788596] leading-relaxed">
                <LocalizedText copyKey="multiSigDesc" />
              </p>
            </div>
          </div>
        </div>

        {/* Footer Navigation Switcher */}
        <div className="flex justify-between items-center text-xs">
          <Link href="/about" className="font-bold text-[#788596] hover:text-[#172B45] flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span><LocalizedText copyKey="previous" />: <LocalizedText copyKey="companyOverview" /></span>
          </Link>
          <span className="text-[#788596]"><LocalizedText copyKey="licensePageNumber" /></span>
          <Link href="/about/careers" className="font-bold text-[#35B83A] hover:underline flex items-center gap-1">
            <span><LocalizedText copyKey="nextCareers" /></span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

      </div>
    </div>
  );
}
