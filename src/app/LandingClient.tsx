"use client";

/**
 * @fileOverview Institutional Landing Page.
 * Fully localized for global financial markets.
 * SEO Note: Metadata is handled via the default title in layout.tsx for this client component.
 */

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { 
  ArrowRight, 
  ChevronRight, 
  ShieldCheck, 
  FileText, 
  Headset, 
  Lock
} from "lucide-react";
import { MarketIcon } from "@/components/MarketIcon";
import { fetchMarketNews, NewsItem } from "@/app/lib/news-service";
import placeholderImages from "@/app/lib/placeholder-images.json";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { cn } from "@/app/lib/utils";
import { WhatIsVarban, HowTradingWorks, FundingAndWithdrawals, VerificationSteps, FeesSummary, RiskWarningBlock, InfoCtas } from "@/components/marketing/InfoBlocks";
import { LandingFaq } from "@/components/marketing/LandingFaq";
import { CompanyInfoBlock } from "@/components/marketing/CompanyInfoBlock";
import { CertificatesSection } from "@/components/marketing/CertificatesSection";
import Reveal from "@/components/ui/reveal";

export default function HomePage() {
  const { t, locale } = useTranslation();
  const [trendingNews, setTrendingNews] = useState<NewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [currentHeroIndex, setCurrentHeroIndex] = useState(0);
  const [activeTrustIndex, setActiveTrustIndex] = useState(0);

  const heroImages = [
    placeholderImages.hero.url,
    placeholderImages.hero_alt.url
  ];

  const trustIndicators = [
    { icon: ShieldCheck, text: t('landing.instantWithdrawals').toUpperCase() },
    { icon: FileText, text: m(locale, 'registeredSeychelles').toUpperCase() },
    { icon: Headset, text: t('landing.techDesk').toUpperCase() },
    { icon: Lock, text: m(locale, 'fsaLicensed').toUpperCase() }
  ];

  useEffect(() => {
    async function loadNews() {
      try {
        const response = await fetchMarketNews();
        if (!response.error) {
          setTrendingNews(response.data?.slice(0, 4) || []);
        }
      } catch (e) {} finally {
        setNewsLoading(false);
      }
    }

    loadNews();

    const heroInterval = setInterval(() => {
      setCurrentHeroIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000);

    const trustInterval = setInterval(() => {
      setActiveTrustIndex((prev) => (prev + 1) % trustIndicators.length);
    }, 3000);

    return () => {
      clearInterval(heroInterval);
      clearInterval(trustInterval);
    };
  }, [heroImages.length, trustIndicators.length]);

  return (
    <div className="flex flex-col bg-white min-h-screen">
      {/* Top Risk Disclaimer */}
      <div className="bg-[#F0F8F2] border-b border-[#DDE8DF] text-[#263445] py-2 px-4 text-center z-[100] relative">
        <p className="text-[11px] leading-relaxed max-w-7xl mx-auto font-medium">
          <strong className="text-[#172B45]">{t('landing.footer.riskWarning')}:</strong> {t('landing.riskWarningText')} 
          <span className="text-[#248F29] font-semibold"> {t('landing.lossStat')} </span> 
          {t('landing.riskContext')}
          <Link href="/risk-disclosure" className="text-[#248F29] font-semibold underline ml-1">{t('landing.learnMore')}</Link>
        </p>
      </div>

      {/* MAIN HERO SECTION */}
      <section className="relative bg-[#172B45] overflow-hidden pt-20 lg:pt-28 pb-24 lg:pb-20 min-h-[620px] flex items-center">
        <div className="absolute inset-0 z-0 pointer-events-none">
          {heroImages.map((src, idx) => (
            <div 
              key={src}
              className={cn(
                "absolute inset-0 transition-opacity duration-1000 ease-in-out",
                idx === currentHeroIndex ? "opacity-100" : "opacity-0"
              )}
            >
              <Image 
                src={src} 
                alt={idx === 0 ? m(locale, "altLiveCharts") : m(locale, "altMarketCharts")} 
                fill 
                className="object-cover"
                priority={idx === 0}
                sizes="100vw"
                data-ai-hint="trading background"
              />
            </div>
          ))}
          <div className="absolute inset-0 bg-[#172B45]/65 z-[5]"></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="max-w-3xl space-y-6 animate-in fade-in slide-in-from-left-4 duration-700 text-center lg:text-left">
            <h1 className="text-4xl sm:text-5xl md:text-[56px] font-bold tracking-tight text-white font-display leading-[1.12]">
              {t('landing.heroTitle')}
            </h1>
            
            <p className="text-sm md:text-base text-white/85 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              {t('landing.heroSubtitle')}
            </p>

            <div className="flex flex-row items-center justify-center lg:justify-start gap-3 pt-2">
              <Link 
                href="/register" 
                className="flex-1 sm:flex-none rounded-lg border border-[#35B83A] bg-[#35B83A] hover:bg-[#2CA331] hover:border-[#2CA331] text-white px-7 h-12 inline-flex items-center justify-center text-xs sm:text-sm font-semibold transition-colors sm:min-w-[172px]"
              >
                {t('auth.register')}
              </Link>
              <Link 
                href="/login" 
                className="flex-1 sm:flex-none rounded-lg bg-white/10 hover:bg-white/20 text-white backdrop-blur-xs border border-white/25 px-7 h-12 inline-flex items-center justify-center text-xs sm:text-sm font-semibold transition-colors sm:min-w-[172px]"
              >
                {t('landing.demoBtn')}
              </Link>
            </div>
          </div>
        </div>

        <div className="absolute bottom-8 left-0 right-0 lg:left-auto lg:bottom-12 lg:right-12 flex justify-center lg:justify-end items-center space-x-4 z-20 px-4">
          <Link
            href="#"
            aria-label={m(locale, "altAppStore")}
            className="opacity-90 hover:opacity-100 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <img
              src="https://commons.wikimedia.org/wiki/Special:Redirect/file/Download_on_the_App_Store_Badge.svg"
              alt={m(locale, "altAppStore")}
              width={135}
              height={40}
              className="h-9 md:h-10 w-auto"
              loading="lazy"
            />
          </Link>
          <Link
            href="#"
            aria-label={m(locale, "altGooglePlay")}
            className="opacity-90 hover:opacity-100 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <img
              src="https://commons.wikimedia.org/wiki/Special:Redirect/file/Google_Play_Store_badge_EN.svg"
              alt={m(locale, "altGooglePlay")}
              width={180}
              height={53}
              className="h-9 md:h-10 w-auto"
              loading="lazy"
            />
          </Link>
        </div>
      </section>

      {/* Trust Indicators Bar */}
      <div className="relative z-10 border-y border-[#DDE8DF] bg-white">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="hidden md:flex items-center justify-between gap-8">
            {trustIndicators.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2.5 text-[10px] font-bold text-[#788596] uppercase tracking-widest">
                <item.icon className="w-4 h-4 text-[#172B45] opacity-30" />
                <span>{item.text}</span>
              </div>
            ))}
          </div>

          <div className="md:hidden flex justify-center items-center h-4 overflow-hidden relative">
            {trustIndicators.map((item, idx) => (
              <div 
                key={idx}
                className={cn(
                  "absolute inset-0 flex items-center justify-center gap-2.5 text-[10px] font-bold text-[#788596] uppercase tracking-widest transition-all duration-700",
                  idx === activeTrustIndex ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                )}
              >
                <item.icon className="w-4 h-4 text-[#172B45] opacity-30" />
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile App Showcase */}
      <section className="bg-[#F0F8F2] py-16 lg:py-20 px-4 border-t border-[#DDE8DF] overflow-hidden">
        <Reveal className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-6">
            <div className="lg:col-span-4 space-y-6 sm:space-y-12 order-2 lg:order-1 text-center lg:text-right">
              <div className="rounded-xl border border-[#DDE8DF] bg-white p-6 space-y-2">
                <h3 className="text-lg font-bold text-[#172B45] tracking-tight">{t('landing.instantWithdrawals')}</h3>
                <p className="text-xs sm:text-sm text-[#788596] leading-relaxed">
                  {t('landing.instantWithdrawalsDesc')}
                </p>
              </div>
              <div className="rounded-xl border border-[#DDE8DF] bg-white p-6 space-y-2">
                <h3 className="text-lg font-bold text-[#172B45] tracking-tight">{t('landing.unmatchedPricing')}</h3>
                <p className="text-xs sm:text-sm text-[#788596] leading-relaxed">
                  {t('landing.unmatchedPricingDesc')}
                </p>
              </div>
            </div>

            <div className="lg:col-span-4 flex justify-center order-1 lg:order-2">
              <div className="relative w-[240px] h-[480px] sm:w-[320px] sm:h-[640px]">
                <Image 
                  src={placeholderImages.mobile_showcase.url} 
                  alt={m(locale, "altMobileApp")} 
                  fill 
                  className="object-contain" 
                  priority
                  sizes="(max-width: 768px) 240px, 320px"
                />
              </div>
            </div>

            <div className="lg:col-span-4 space-y-6 sm:space-y-12 order-3 lg:order-3 text-center lg:text-left">
              <div className="rounded-xl border border-[#DDE8DF] bg-white p-6 space-y-2">
                <h3 className="text-lg font-bold text-[#172B45] tracking-tight">{t('landing.ultraFastExecution')}</h3>
                <p className="text-xs sm:text-sm text-[#788596] leading-relaxed">
                  {t('landing.ultraFastExecutionDesc')}
                </p>
              </div>
              <div className="rounded-xl border border-[#DDE8DF] bg-white p-6 space-y-2">
                <h3 className="text-lg font-bold text-[#172B45] tracking-tight">{t('landing.swapFree')}</h3>
                <p className="text-xs sm:text-sm text-[#788596] leading-relaxed">
                  {t('landing.swapFreeDesc')}
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Active Markets */}
      <section className="py-16 lg:py-20 bg-white border-t border-[#DDE8DF]">
        <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-10">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#248F29]">{t('landing.marketRegistryTitle')}</span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172B45] font-display">{t('landing.activeInstruments')}</h2>
            </div>
            <Link href="/markets" className="text-xs font-semibold text-[#248F29] flex items-center gap-1.5 hover:underline">
              {t('landing.viewAllSymbols')} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-white border border-[#DDE8DF] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F7FBF8] border-b border-[#DDE8DF]">
                  <tr className="text-xs font-semibold text-[#788596]">
                    <th className="px-5 py-3.5">{t('tables.instrument')}</th>
                    <th className="px-5 py-3.5">{t('landing.lastPrice')}</th>
                    <th className="px-5 py-3.5">{t('landing.24hChange')}</th>
                    <th className="px-5 py-3.5 text-right">{t('landing.action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EFE8]">
                  {[
                    { symbol: "BTC/USD", name: "Bitcoin", price: "97,842.20", change: "+2.50%", isUp: true },
                    { symbol: "XAU/USD", name: "Gold Spot", price: "2,743.21", change: "+1.25%", isUp: true },
                    { symbol: "EUR/USD", name: "Euro / US Dollar", price: "1.0512", change: "-0.45%", isUp: false },
                    { symbol: "AAPL", name: "Apple Inc.", price: "189.47", change: "+1.15%", isUp: true },
                    { symbol: "WTI/USD", name: "Crude Oil", price: "72.18", change: "-0.82%", isUp: false }
                  ].map((ticker) => (
                    <tr key={ticker.symbol} className="hover:bg-[#F7FBF8] transition-colors group">
                      <td className="px-5 py-4">
                        <div className="flex items-center space-x-3.5">
                          <MarketIcon symbol={ticker.symbol} size="md" />
                          <div>
                            <span className="text-xs font-bold text-[#172B45] block font-mono">{ticker.symbol}</span>
                            <span className="text-xs text-[#788596]">{ticker.name}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-base font-bold text-[#172B45] font-mono tabular-nums">{ticker.price}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold font-mono ${ticker.isUp ? 'bg-[#E7F7E8] text-[#248F29]' : 'bg-[#FDF2F3] text-[#DC2626]'}`}>
                          {ticker.change}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link 
                          href={`/client/terminal?symbol=${ticker.symbol}`}
                          className="inline-flex items-center rounded-lg border border-[#35B83A] px-4 h-9 bg-[#35B83A] hover:bg-[#2CA331] text-white text-xs font-semibold transition-colors"
                        >
                          {t('landing.nav.trading')}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-xs text-[#788596] mt-3">
            Sample quotes only. Live prices and stake limits load in the trading terminal.
          </p>
        </Reveal>
      </section>

      {/* Information for new visitors */}
      <section className="py-16 lg:py-20 bg-[#F0F8F2] border-t border-[#DDE8DF]">
        <Reveal className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2.5">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172B45] font-display">{m(locale, "knowPlatform")}</h2>
            <p className="text-sm text-[#788596] leading-relaxed max-w-2xl">
              Instruments, execution, funding, and fees at a glance.
            </p>
            <InfoCtas className="pt-2" />
          </div>
          <WhatIsVarban />
          <HowTradingWorks />
          <FundingAndWithdrawals />
          <VerificationSteps />
          <FeesSummary />
          <LandingFaq />
          <RiskWarningBlock />
          <CompanyInfoBlock />
          <CertificatesSection showLinkToAll />
        </Reveal>
      </section>

      {/* Intelligence Section */}
      <section className="py-16 lg:py-20 bg-white border-t border-[#DDE8DF]">
        <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12 space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172B45] font-display">{t('landing.marketIntelligence')}</h2>
            <p className="text-sm text-[#788596] max-w-xl mx-auto leading-relaxed">
              {t('landing.marketIntelligenceDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {newsLoading ? (
              [1, 2, 3, 4].map(i => <div key={i} className="bg-[#F0F8F2] rounded-xl h-64 animate-pulse border border-[#DDE8DF]" />)
            ) : trendingNews.map((item) => (
              <Link href={`/news/${item.uuid}`} key={item.uuid} className="group block bg-white rounded-xl border border-[#DDE8DF] overflow-hidden hover:border-[#35B83A] transition-colors">
                <div className="aspect-video bg-[#F0F8F2] overflow-hidden relative">
                  {item.image && <img src={item.image} alt={item.title} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                  <div className="absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 bg-white/95 text-[10px] font-semibold text-[#248F29] border border-[#DDE8DF]">
                    {item.publisher}
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  <h4 className="text-sm font-semibold text-[#172B45] leading-snug group-hover:text-[#248F29] transition-colors line-clamp-2">
                    {item.title}
                  </h4>
                  <div className="flex items-center text-xs font-semibold text-[#248F29] pt-2 border-t border-[#E7EFE8]">
                    {t('help.readGuide')} <ChevronRight className="w-3.5 h-3.5 ml-1" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Footer Banner */}
      <section className="relative w-full bg-[#F0F8F2] border-t border-[#DDE8DF] py-14 sm:py-16">
        <Reveal className="max-w-6xl mx-auto px-4">
          <div className="bg-[#172B45] text-white rounded-2xl p-6 sm:p-8 md:p-12 flex flex-col md:flex-row justify-between items-center gap-6 sm:gap-8 border border-[#263B59]">
            <div className="space-y-3 max-w-xl">
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight leading-tight">
                {t('landing.lowestSpreads')}
              </h2>
              <p className="text-xs md:text-sm text-white/80 leading-relaxed">
                {t('landing.lowestSpreadsDesc')}
              </p>
            </div>
            
            <div className="flex flex-row items-center gap-3 w-full md:w-auto shrink-0">
              <Link 
                href="/register" 
                className="flex-1 md:flex-none rounded-lg border border-[#35B83A] bg-[#35B83A] hover:bg-[#2CA331] hover:border-[#2CA331] text-white px-7 h-11 inline-flex items-center justify-center text-xs font-semibold transition-colors"
              >
                {t('auth.register')}
              </Link>
              <Link 
                href="/login" 
                className="flex-1 md:flex-none rounded-lg bg-white/10 border border-white/20 hover:bg-white/20 text-white px-7 h-11 inline-flex items-center justify-center text-xs font-semibold transition-colors"
              >
                {t('landing.demoBtn')}
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
