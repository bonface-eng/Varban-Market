"use client";

import AppSelect from "@/components/ui/app-select";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight, ChevronDown, Globe } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useTranslation } from "@/app/lib/i18n-context";
import { LANGUAGE_LABELS, LocaleCode } from "@/app/lib/i18n-dictionary";
import ThemeToggle from "@/components/ui/theme-toggle";
/**
 * @fileOverview Public Landing Page Navigation.
 */

export default function Navbar() {
  const pathname = usePathname();
  const { t, locale, setLocale } = useTranslation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  
  const isStrict = pathname?.startsWith('/client') || pathname?.startsWith('/admin');
  if (isStrict) return null;

  const publicLinks = [
    { 
      label: t('landing.nav.trading'), 
      href: "/how-it-works",
      hasDropdown: true,
      dropdownItems: {
        sections: [
          {
            title: t('landing.nav.accounts'),
            items: [
              { label: t('landing.nav.standard'), href: "/accounts/standard" },
              { label: t('landing.nav.professional'), href: "/accounts/professional" },
              { label: t('landing.nav.demo'), href: "/accounts/demo" },
            ]
          },
          {
            title: t('landing.nav.conditions'),
            items: [
              { label: t('landing.nav.payments'), href: "/how-it-works/payments" },
              { label: t('landing.nav.fees'), href: "/terms/fees" },
              { label: t('landing.nav.protection'), href: "/protection" },
              { label: t('landing.nav.execution'), href: "/terms/order-execution" },
            ]
          }
        ]
      }
    },
    { 
      label: t('landing.nav.markets'), 
      href: "/markets",
      hasDropdown: true,
      dropdownItems: {
        sections: [
          {
            title: t('landing.nav.assetClasses'),
            hideTitle: true,
            items: [
              { label: t('landing.nav.all'), href: "/markets" },
              { label: t('landing.nav.forex'), href: "/markets/forex" },
              { label: t('landing.nav.crypto'), href: "/markets?cat=Crypto" },
              { label: t('landing.nav.indices'), href: "/markets?cat=Equities" },
              { label: t('landing.nav.commodities'), href: "/markets/commodities" },
            ]
          }
        ]
      }
    },
    { 
      label: t('landing.nav.platforms'), 
      href: "/technology",
      hasDropdown: true,
      dropdownItems: {
        sections: [
          {
            title: t('landing.nav.terminals'),
            items: [
              { label: t('landing.nav.web'), href: "/client/terminal" },
              { label: t('landing.nav.desktop'), href: "/platforms/desktop" },
            ]
          },
          {
            title: t('landing.nav.mobile'),
            items: [
              { label: t('landing.nav.mobile'), href: "/platforms/mobile" },
              { label: t('workspace.client.vps'), href: "/platforms/vps" },
            ]
          }
        ]
      }
    },
    { 
      label: t('landing.nav.resources'), 
      href: "/help",
      hasDropdown: true,
      dropdownItems: {
        sections: [
          {
            title: t('landing.nav.analysis'),
            items: [
              { label: t('landing.nav.intelligence'), href: "/client/news" },
              { label: t('landing.nav.calendar'), href: "/client/calendar" },
            ]
          },
          {
            title: t('nav.help'),
            items: [
              { label: t('nav.help'), href: "/help" },
              { label: "FAQ", href: "/help" },
            ]
          }
        ]
      }
    },
    { 
      label: t('landing.nav.company'), 
      href: "/about",
      hasDropdown: true,
      dropdownItems: {
        sections: [
          {
            title: t('landing.nav.about'),
            items: [
              { label: t('landing.nav.about'), href: "/about" },
              { label: t('landing.nav.why'), href: "/technology" },
              { label: t('nav.contact'), href: "/about/contact" },
              { label: t('landing.nav.blog'), href: "/about/press" },
            ]
          },
          {
            title: t('landing.nav.corporate'),
            items: [
              { label: t('landing.nav.regulation'), href: "/about/licenses" },
              { label: t('landing.nav.legal'), href: "/terms" },
              { label: t('landing.nav.protection'), href: "/protection" },
            ]
          },
          {
            title: t('landing.nav.solutions'),
            items: [
              { label: t('landing.nav.rewards'), href: "/client/referral" },
            ]
          }
        ]
      }
    },
    { label: "Varban Academy", href: "https://www.varbanacademy.com", isExternal: true },
    { label: t('nav.partners'), href: "/client/referral", isExternal: true }
  ];

  return (
    <nav className="bg-white border-b border-[#DDE8DF] sticky top-0 z-[500] h-16 shrink-0 flex items-center shadow-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center">
              <Image 
                src="/assets/logo2.png"
                alt="Varban Markets"
                width={100}
                height={22}
                style={{ height: 'auto' }}
                className="w-auto object-contain"
                priority
              />
            </Link>

            <div className="hidden lg:flex items-center space-x-5">
              {publicLinks.map((link) => (
                <div 
                  key={link.label}
                  className="relative group h-16 flex items-center"
                  onMouseEnter={() => link.hasDropdown && setActiveDropdown(link.label)}
                  onMouseLeave={() => link.hasDropdown && setActiveDropdown(null)}
                >
                  <Link
                    href={link.href}
                    className={cn(
                      "text-[13px] font-medium transition-colors duration-200 flex items-center gap-1",
                      pathname === link.href ? "text-[#248F29] font-semibold" : "text-[#263445] hover:text-[#248F29]"
                    )}
                  >
                    {link.label}
                    {link.hasDropdown && <ChevronDown className="w-3.5 h-3.5 text-[#788596]" />}
                    {link.isExternal && <ArrowUpRight className="w-3 h-3 text-[#788596]" />}
                  </Link>

                  {link.hasDropdown && activeDropdown === link.label && (
                    <div className={cn(
                      "absolute top-[calc(100%-8px)] left-0 bg-white border border-[#DDE8DF] shadow-xl animate-in fade-in slide-in-from-top-1 duration-150 z-[600] rounded-xl",
                      link.dropdownItems!.sections.length === 1 ? "w-[240px] p-5 grid-cols-1" : 
                      link.dropdownItems!.sections.length === 2 ? "w-[500px] p-7 grid-cols-2" : "w-[740px] p-7 grid-cols-3",
                      "grid gap-7"
                    )}>
                      {link.dropdownItems!.sections.map((section: any, sIdx: number) => (
                        <div key={sIdx} className="space-y-3">
                          {!section.hideTitle && (
                            <span className="text-[10px] font-semibold text-[#788596] uppercase tracking-[0.09em] block border-b border-[#E7EFE8] pb-2">
                              {section.title}
                            </span>
                          )}
                          <div className="flex flex-col space-y-2.5">
                            {section.items.map((item: any, iIdx: number) => (
                              <Link key={iIdx} href={item.href} className="text-[13px] font-medium text-[#263445] hover:text-[#248F29] transition-colors">
                                {item.label}
                              </Link>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="hidden lg:flex items-center space-x-4">
            <div className="flex items-center bg-[#F7FBF8] border border-[#DDE8DF] px-3 py-1 space-x-2 rounded-lg">
               <Globe className="w-3.5 h-3.5 text-[#35B83A]" />
               <div className="relative flex items-center">
                  <AppSelect 
                    value={locale}
                    aria-label={t("workspace.menu.selectLanguage")}
                    onChange={(e) => setLocale(e.target.value as LocaleCode)}
                    className="min-h-7 w-auto min-w-[100px] bg-transparent text-xs font-semibold text-[#172B45] outline-none cursor-pointer pr-1"
                  >
                    {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                      <option key={code} value={code}>{label}</option>
                    ))}
                  </AppSelect>
               </div>
            </div>

            <ThemeToggle variant="icon" />
            <div className="flex items-center space-x-2.5">
              <Link 
                href="/login" 
                className="bg-white hover:bg-[#F0F8F2] border border-[#DDE8DF] text-[#172B45] text-xs font-semibold px-4 h-10 inline-flex items-center justify-center transition-colors rounded-lg"
              >
                {t('auth.signIn')}
              </Link>
              <Link 
                href="/register" 
                className="bg-[#35B83A] hover:bg-[#2CA331] text-white text-xs font-semibold px-5 h-10 inline-flex items-center justify-center transition-colors duration-200 rounded-lg"
              >
                {t('auth.register')}
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle variant="icon" className="h-9 w-9" />
            <button 
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={t(isMobileMenuOpen ? "workspace.menu.closeNavigation" : "workspace.menu.openNavigation")} className="p-2 text-[#172B45] hover:bg-[#F0F8F2] transition-colors"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[1000] bg-white lg:hidden animate-in fade-in duration-200">
          <div className="flex flex-col h-full">
            <div className="h-16 border-b border-[#DDE8DF] flex items-center justify-between px-4 shrink-0">
              <Image 
                src="/assets/logo2.png" 
                alt="Varban Markets"
                width={90}
                height={20}
                className="w-auto object-contain"
              />
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label={t("workspace.menu.closeNavigation")} className="p-2 text-[#172B45]"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="flex-grow overflow-y-auto public-page-scrollbar overscroll-contain touch-pan-y p-6 space-y-8">
              <div className="space-y-3">
                <div className="p-3.5 bg-[#F0F8F2] border border-[#DDE8DF] flex justify-between items-center rounded-xl">
                   <span className="text-xs font-medium text-[#788596]">{t('workspace.menu.selectLanguage')}</span>
                   <AppSelect 
                      value={locale}
                      onChange={(e) => setLocale(e.target.value as LocaleCode)}
                      className="w-auto min-w-[130px] rounded-lg border border-[#DDE8DF] bg-white px-3 py-2 text-xs font-semibold text-[#172B45] outline-none"
                    >
                      {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                        <option key={code} value={code}>{label}</option>
                      ))}
                    </AppSelect>
                </div>
                <div className="p-3.5 bg-[#F0F8F2] border border-[#DDE8DF] flex justify-between items-center gap-3 rounded-xl">
                  <span className="text-xs font-medium text-[#788596]">Theme</span>
                  <ThemeToggle variant="segmented" className="w-[180px]" />
                </div>
              </div>

              <nav className="flex flex-col space-y-5">
                {publicLinks.map((link) => (
                  <div key={link.label}>
                    <div
                      className="text-sm font-semibold text-[#172B45] flex items-center justify-between"
                      onClick={() => !link.hasDropdown && setIsMobileMenuOpen(false)}
                    >
                      {link.hasDropdown ? (
                         <span>{link.label}</span>
                      ) : (
                        <Link href={link.href} className="w-full">{link.label}</Link>
                      )}
                      {link.isExternal && <ArrowUpRight className="w-4 h-4 text-[#788596]" />}
                    </div>
                    {link.hasDropdown && (
                      <div className="mt-3 pl-4 flex flex-col space-y-4 border-l-2 border-[#E7EFE8]">
                        {link.dropdownItems!.sections.map((section: any, sIdx: number) => (
                          <div key={sIdx}>
                            {!section.hideTitle && (
                              <span className="text-[10px] font-semibold text-[#788596] uppercase tracking-[0.09em] mb-2 block">
                                {section.title}
                              </span>
                            )}
                            <div className="flex flex-col space-y-2.5">
                              {section.items.map((item: any, iIdx: number) => (
                                <Link 
                                  key={iIdx} 
                                  href={item.href} 
                                  onClick={() => setIsMobileMenuOpen(false)} 
                                  className="text-[13px] font-medium text-[#263445] hover:text-[#248F29]"
                                >
                                  {item.label}
                                </Link>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </nav>
              <div className="flex flex-col gap-3 pt-4 pb-12">
                <Link 
                  href="/register" 
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full h-11 inline-flex items-center justify-center text-xs font-semibold bg-[#35B83A] hover:bg-[#2CA331] text-white rounded-lg"
                >
                  {t('auth.register')}
                </Link>
                <Link 
                  href="/login" 
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full h-11 inline-flex items-center justify-center text-xs font-semibold bg-white border border-[#DDE8DF] text-[#172B45] rounded-lg"
                >
                  {t('auth.signIn')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
