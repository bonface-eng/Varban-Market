"use client";

/**
 * @fileOverview Institutional Regulatory Footer.
 * Fully Localized for Multilingual Support.
 * Uses the Varban green accent and shared workspace palette.
 */

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTranslation } from "@/app/lib/i18n-context";
import { useCompanyProfile } from "@/app/lib/use-company";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import ThemeToggle from "@/components/ui/theme-toggle";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const pathname = usePathname();
  const { t, locale } = useTranslation();
  const company = useCompanyProfile();

  // Legal text is composed from the live company profile.
  const fill = (tpl: string, vars: Record<string, string>) =>
    Object.entries(vars).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v), tpl);
  const legalVars = {
    legalName: company.legalName,
    registeredOffice: company.registeredOffice.address,
    registrationNumber: company.registrationNumber,
    regulator: company.regulator,
    licenseNumber: company.licenseNumber,
  };
  const companyInfoText = [
    fill(t('landing.footer.disclosures.companyInfo'), legalVars),
    company.registrationNumber ? fill(t('landing.footer.disclosures.registrationLine'), legalVars) : '',
    company.regulator && company.licenseNumber ? fill(t('landing.footer.disclosures.regulatedLine'), legalVars) : '',
  ].filter(Boolean).join(' ');
  
  const isStrict = pathname?.startsWith('/client') || 
                   pathname?.startsWith('/admin') ||
                   ['/login', '/register', '/forgot-password'].includes(pathname);

  if (isStrict) return null;

  return (
    <footer className="bg-white text-[#172B45] border-t border-[#DDE8DF] pt-14 pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          <div className="md:col-span-1">
            <div className="flex items-center mb-4">
              <Image 
                src="/assets/logo2.png"
                alt="Varban Markets"
                width={100}
                height={22}
                style={{ height: 'auto' }}
                className="w-auto object-contain"
                priority
              />
            </div>
            <p className="text-xs text-[#788596] leading-relaxed max-w-xs">
              {company.legalName}. <br />
              {t('landing.footer.disclosures.authNotice')}
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-8 md:grid-cols-2 md:col-span-2">
            <div>
              <h4 className="text-xs font-semibold text-[#172B45] mb-3.5">{t('landing.footer.tools')}</h4>
              <ul className="space-y-2.5 text-xs text-[#788596]">
                <li><Link href="/markets" className="hover:text-[#248F29] transition-colors font-medium">{t('nav.markets')}</Link></li>
                <li><Link href="/how-it-works" className="hover:text-[#248F29] transition-colors font-medium">{t("landing.nav.trading")}</Link></li>
                <li><Link href="/terms/trading-rules" className="hover:text-[#248F29] transition-colors font-medium">{t("landing.nav.conditions")}</Link></li>
                <li><Link href="/terms/market-data" className="hover:text-[#248F29] transition-colors font-medium">{t('landing.footer.data')}</Link></li>
              </ul>
            </div>
            
            <div>
              <h4 className="text-xs font-semibold text-[#172B45] mb-3.5">{t('landing.footer.legal')}</h4>
              <ul className="space-y-2.5 text-xs text-[#788596]">
                <li><Link href="/terms" className="hover:text-[#248F29] transition-colors font-medium">{t('landing.footer.terms')}</Link></li>
                <li><Link href="/terms/risk-disclosure" className="hover:text-[#248F29] transition-colors font-medium">{t('landing.footer.riskWarning')}</Link></li>
                <li><Link href="/terms/aml-kyc" className="hover:text-[#248F29] transition-colors font-medium">{t('landing.footer.aml')}</Link></li>
                <li><Link href="/terms/privacy" className="hover:text-[#248F29] transition-colors font-medium">{t('landing.footer.privacy')}</Link></li>
              </ul>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#172B45] mb-3.5">{t('landing.footer.support')}</h4>
            <ul className="space-y-2.5 text-xs text-[#788596]">
              <li><Link href="/terms/fees" className="hover:text-[#248F29] transition-colors font-medium">{m(locale, "fees")}</Link></li>
              <li><Link href="/terms/complaints" className="hover:text-[#248F29] transition-colors font-medium">{m(locale, "complaints")}</Link></li>
              <li><Link href="/help" className="hover:text-[#248F29] transition-colors font-medium">{t('nav.help')}</Link></li>
              <li><Link href="/contact" className="hover:text-[#248F29] transition-colors font-medium">{t('nav.contact')}</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-[#DDE8DF] space-y-4 text-xs text-[#788596] leading-relaxed max-w-5xl">
          <p>
            {companyInfoText}
          </p>
          
          <p>
            {t('landing.footer.disclosures.authNotice')}
          </p>
          
          <p>
            <span className="text-[#172B45] font-semibold">{t('landing.footer.riskWarning')}:</span> {t('landing.footer.disclosures.riskWarningFull')} <Link href="/risk-disclosure" className="text-[#248F29] underline font-semibold ml-1">{t("landing.learnMore")}</Link>
          </p>
          
          <p>
            {t('landing.footer.disclosures.restrictedRegions')}
          </p>
          
          <p>
            {t('landing.footer.disclosures.noAdvice')}
          </p>
          
          <p>
            {t('landing.footer.disclosures.copyrightNotice')}
          </p>
          
          <p>
            {t('landing.footer.disclosures.pciNotice')}
          </p>
        </div>

        <div className="mt-10 pt-6 border-t border-[#DDE8DF] flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-[#788596]">
            &copy; {currentYear} Varban Markets Ltd. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="flex space-x-5 text-xs font-semibold text-[#248F29]">
              <span>ISO/IEC 27001:2022 Verified</span>
              <span>PCI-DSS Level 1 v4.0 Secure</span>
            </div>
            <ThemeToggle variant="segmented" className="w-[180px]" />
          </div>
        </div>
      </div>
    </footer>
  );
}
