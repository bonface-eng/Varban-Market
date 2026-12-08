import Link from "next/link";
import { Newspaper, Download, Calendar, ArrowRight, ArrowLeft } from "lucide-react";
import LocalizedText from "@/components/marketing/LocalizedText";
import LocalizedDate from "@/components/marketing/LocalizedDate";

export default function AboutPressPage() {
  const navTabs = [
    { labelKey: "companyOverview", href: "/about", active: false },
    { labelKey: "registrationSecurity", href: "/about/licenses", active: false },
    { labelKey: "careersCulture", href: "/about/careers", active: false },
    { labelKey: "pressNews", href: "/about/press", active: true },
    { labelKey: "contactSupport", href: "/about/contact", active: false },
  ];

  const pressReleases = [
    { date: "2026-09-15", titleKey: "pressRelease1Title", summaryKey: "pressRelease1Summary" },
    { date: "2026-06-22", titleKey: "pressRelease2Title", summaryKey: "pressRelease2Summary" },
    { date: "2026-03-10", titleKey: "pressRelease3Title", summaryKey: "pressRelease3Summary", statusKey: "regulatoryAnnouncement" },
  ];

  return (
    <div className="bg-[#F7F7F5] min-h-screen py-12 text-[#0A0A0A]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Page Header */}
        <div className="border-b border-[#E4E4E4] pb-8 mb-8">
          <div className="flex items-center space-x-2 text-[10px] font-bold text-[#0055FF] uppercase tracking-widest mb-2">
            <Newspaper className="w-4 h-4" />
            <span><LocalizedText copyKey="pressSuite" /></span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#0A0A0A]">
            <LocalizedText copyKey="pressSuite" />
          </h1>
          <p className="text-xs text-[#6B7280] mt-3 leading-relaxed max-w-3xl">
            <LocalizedText copyKey="pressAssetsDesc" />
          </p>
        </div>

        {/* About Suite Sub-Navigation */}
        <div className="flex overflow-x-auto no-scrollbar space-x-2 border-b border-[#E4E4E4] pb-4 mb-10">
          {navTabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-colors border ${
                tab.active
                  ? "bg-[#0A0A0A] text-white border-[#0A0A0A]"
                  : "bg-white text-[#6B7280] border-[#E4E4E4] hover:bg-[#F7F7F5] hover:text-[#0A0A0A]"
              }`}
            >
              <LocalizedText copyKey={tab.labelKey} />
            </Link>
          ))}
        </div>

        {/* Media Kit Download Banner */}
        <div className="bg-[#0A0A0A] text-white p-8 mb-12 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-md">
          <div>
            <span className="text-[10px] font-bold text-[#0055FF] uppercase tracking-widest block mb-1"><LocalizedText copyKey="brandKit" /></span>
            <h2 className="text-lg font-bold uppercase tracking-tight"><LocalizedText copyKey="downloadPressAssets" /></h2>
            <p className="text-xs text-[#6B7280] mt-1 max-w-xl"><LocalizedText copyKey="pressIntro" /></p>
          </div>
          <a
            href="/assets/logo2.png"
            download
            className="px-5 py-3 bg-[#0055FF] hover:bg-[#0044cc] text-white text-xs font-bold uppercase tracking-wider flex items-center space-x-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span><LocalizedText copyKey="downloadBrandLogo" /></span>
          </a>
        </div>

        {/* Press Releases Feed */}
        <div className="bg-white border border-[#E4E4E4] p-8 md:p-12 space-y-8 mb-12 shadow-sm">
          <div>
            <span className="text-[10px] font-bold text-[#0055FF] uppercase tracking-widest block mb-1"><LocalizedText copyKey="newsroom" /></span>
            <h2 className="text-xl font-bold uppercase tracking-tight text-[#0A0A0A]"><LocalizedText copyKey="latestAnnouncements" /></h2>
          </div>

          <div className="space-y-6 divide-y divide-[#E4E4E4]">
            {pressReleases.map((item, idx) => (
              <div key={idx} className={idx === 0 ? "space-y-2" : "pt-6 space-y-2"}>
                <div className="flex items-center space-x-2 text-[10px] font-mono text-[#6B7280]">
                  <Calendar className="w-3 h-3 text-[#0055FF]" />
                  <span><LocalizedDate value={item.date} /></span>
                </div>
                <h3 className="text-sm font-bold text-[#0A0A0A] hover:text-[#0055FF] transition-colors cursor-pointer"><LocalizedText copyKey={item.titleKey} /></h3>
                <p className="text-xs text-[#6B7280] leading-relaxed"><LocalizedText copyKey={item.summaryKey} /></p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Navigation Switcher */}
        <div className="flex justify-between items-center text-xs">
          <Link href="/about/careers" className="font-bold text-[#6B7280] hover:text-[#0A0A0A] flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span><LocalizedText copyKey="previous" />: <LocalizedText copyKey="careersCulture" /></span>
          </Link>
          <span className="text-[#6B7280]"><LocalizedText copyKey="pressPageNumber" /></span>
          <Link href="/about/contact" className="font-bold text-[#0055FF] hover:underline flex items-center gap-1">
            <span><LocalizedText copyKey="nextContact" /></span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

      </div>
    </div>
  );
}
