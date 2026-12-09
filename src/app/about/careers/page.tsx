import Link from "next/link";
import { Users, Briefcase, Zap, Heart, CheckCircle2, ArrowRight, ArrowLeft } from "lucide-react";
import LocalizedText from "@/components/marketing/LocalizedText";

export default function AboutCareersPage() {
  const navTabs = [
    { labelKey: "companyOverview", href: "/about", active: false },
    { labelKey: "registrationSecurity", href: "/about/licenses", active: false },
    { labelKey: "careersCulture", href: "/about/careers", active: true },
    { labelKey: "pressNews", href: "/about/press", active: false },
    { labelKey: "contactSupport", href: "/about/contact", active: false },
  ];

  const positions = [
    { titleKey: "jobSeniorEngineer", departmentKey: "deptExecution", locationKey: "remoteGlobal" },
    { titleKey: "jobLeadDeveloper", departmentKey: "deptTradingFrontend", locationKey: "seychellesRemote" },
    { titleKey: "jobRiskAnalyst", departmentKey: "deptAnalytics", locationKey: "remoteGlobal" },
    { titleKey: "jobComplianceOfficer", departmentKey: "deptCompliance", locationKey: "seychellesRemote" },
    { titleKey: "jobSupportSpecialist", departmentKey: "deptClientOperations", locationKey: "remoteGlobal" },
  ];

  return (
    <div className="bg-[#F0F8F2] min-h-screen py-12 text-[#172B45]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Page Header */}
        <div className="border-b border-[#DDE8DF] pb-8 mb-8">
          <div className="flex items-center space-x-2 text-[10px] font-bold text-[#35B83A] uppercase tracking-widest mb-2">
            <Users className="w-4 h-4" />
            <span><LocalizedText copyKey="careerSuite" /></span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#172B45]">
            <LocalizedText copyKey="careersTitle" />
          </h1>
          <p className="text-xs text-[#788596] mt-3 leading-relaxed max-w-3xl">
            <LocalizedText copyKey="careersIntro" />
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

        {/* Culture & Benefits Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white border border-[#DDE8DF] p-6 space-y-3">
            <Zap className="w-5 h-5 text-[#35B83A]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]"><LocalizedText copyKey="remoteFirst" /></h3>
            <p className="text-xs text-[#788596] leading-relaxed"><LocalizedText copyKey="remoteDesc" /></p>
          </div>
          <div className="bg-white border border-[#DDE8DF] p-6 space-y-3">
            <Heart className="w-5 h-5 text-[#35B83A]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]"><LocalizedText copyKey="comprehensiveBenefits" /></h3>
            <p className="text-xs text-[#788596] leading-relaxed"><LocalizedText copyKey="benefitsDesc" /></p>
          </div>
          <div className="bg-white border border-[#DDE8DF] p-6 space-y-3">
            <Briefcase className="w-5 h-5 text-[#172B45]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]"><LocalizedText copyKey="highImpactGrowth" /></h3>
            <p className="text-xs text-[#788596] leading-relaxed"><LocalizedText copyKey="highImpactDesc" /></p>
          </div>
        </div>

        {/* Open Positions List */}
        <div className="bg-white border border-[#DDE8DF] p-8 md:p-12 space-y-6 mb-12 shadow-sm">
          <div className="flex justify-between items-center border-b border-[#DDE8DF] pb-4">
            <div>
              <span className="text-[10px] font-bold text-[#35B83A] uppercase tracking-widest block mb-1"><LocalizedText copyKey="currentOpportunities" /></span>
              <h2 className="text-xl font-bold uppercase tracking-tight text-[#172B45]"><LocalizedText copyKey="openPositions" /> ({positions.length})</h2>
            </div>
          </div>

          <div className="divide-y divide-[#DDE8DF]">
            {positions.map((job, idx) => (
              <div key={idx} className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#172B45] hover:text-[#35B83A] transition-colors cursor-pointer"><LocalizedText copyKey={job.titleKey} /></h3>
                  <div className="flex items-center space-x-3 text-[10px] text-[#788596] mt-1 font-mono">
                    <span><LocalizedText copyKey={job.departmentKey} /></span>
                    {job.locationKey && (
                      <>
                        <span>&bull;</span>
                        <span><LocalizedText copyKey={job.locationKey} /></span>
                      </>
                    )}
                    <span>&bull;</span>
                    <span className="font-bold text-[#35B83A]"><LocalizedText copyKey="fullTime" /></span>
                  </div>
                </div>
                <a 
                  href="mailto:careers@varbanmarkets.com"
                  className="px-4 py-2 bg-[#172B45] text-white hover:bg-[#35B83A] transition-colors text-[10px] font-bold uppercase tracking-widest text-center whitespace-nowrap"
                >
                  <LocalizedText copyKey="applyForRole" /> &rarr;
                </a>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Navigation Switcher */}
        <div className="flex justify-between items-center text-xs">
          <Link href="/about/licenses" className="font-bold text-[#788596] hover:text-[#172B45] flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span><LocalizedText copyKey="previous" />: <LocalizedText copyKey="registrationSecurity" /></span>
          </Link>
          <span className="text-[#788596]"><LocalizedText copyKey="careerPageNumber" /></span>
          <Link href="/about/press" className="font-bold text-[#35B83A] hover:underline flex items-center gap-1">
            <span><LocalizedText copyKey="nextPress" /></span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

      </div>
    </div>
  );
}
