'use client';

import Link from "next/link";
import { useCompanyProfile } from "@/app/lib/use-company";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";

/**
 * @fileOverview Institutional Company Information Block.
 * Defensive implementation to prevent runtime errors during profile synchronization.
 * Strictly Seychelles-based jurisdiction.
 */
export function CompanyInfoBlock({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const c = useCompanyProfile();
  const { locale } = useTranslation();
  const H = headingLevel === 2 ? "h2" : "h3";

  return (
    <section className="rounded-xl bg-white border border-[#E7E3E0] p-7 md:p-9 space-y-4 text-[#191719]" aria-labelledby="company-info-heading">
      <div>
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] block mb-1.5 text-[#D95800]">{m(locale, "company")}</span>
        <H id="company-info-heading" className="text-xl md:text-2xl font-bold tracking-tight text-[#191719]">{m(locale, "companyInfo")}</H>
      </div>
      <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 text-sm">
        <div>
          <dt className="text-xs font-semibold text-[#777477]">{m(locale, "legalName")}</dt>
          <dd className="mt-1 font-medium text-[#191719]">{c.legalName || "Varban Markets Ltd"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-[#777477]">{m(locale, "registeredIn")}</dt>
          <dd className="mt-1 font-medium text-[#191719]">{c.registeredOffice?.country || "Seychelles"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-[#777477]">{c.registeredOffice?.label || m(locale, "registeredOffice")}</dt>
          <dd className="mt-1 font-medium text-[#191719]">{c.registeredOffice?.address || "Victoria, Mahé, Republic of Seychelles"}</dd>
        </div>
        {c.registrationNumber && (
          <div>
            <dt className="text-xs font-semibold text-[#777477]">{m(locale, "registrationNumber")}</dt>
            <dd className="mt-1 font-medium text-[#191719]">{c.registrationNumber}</dd>
          </div>
        )}
        {c.regulator && (
          <div>
            <dt className="text-xs font-semibold text-[#777477]">{m(locale, "regulator")}</dt>
            <dd className="mt-1 font-medium text-[#191719]">{c.regulator}{c.licenseNumber ? `, licence ${c.licenseNumber}` : ""}</dd>
          </div>
        )}
        <div>
          <dt className="text-xs font-semibold text-[#777477]">{m(locale, "support")}</dt>
          <dd className="mt-1">
            <a href={`mailto:${c.supportEmail || "support@varbanmarkets.com"}`} className="text-[#D95800] font-semibold hover:underline">
              {c.supportEmail || "support@varbanmarkets.com"}
            </a>
          </dd>
        </div>
      </dl>
      <p className="text-xs text-[#777477]">
        {m(locale, "more")} <Link href="/about" className="text-[#D95800] font-semibold hover:underline">{m(locale, "about")}</Link>,{" "}
        <Link href="/about/licenses" className="text-[#D95800] font-semibold hover:underline">{m(locale, "registrationSecurity")}</Link>,{" "}
        <Link href="/contact" className="text-[#D95800] font-semibold hover:underline">{m(locale, "contact")}</Link>.
      </p>
    </section>
  );
}
