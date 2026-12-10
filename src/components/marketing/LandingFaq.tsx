"use client";

import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";

export function LandingFaq() {
  const { locale } = useTranslation();
  return (
    <section className="rounded-xl bg-white border border-[#E7E3E0] p-7 md:p-9 space-y-5 text-[#191719]" aria-labelledby="landing-faq-heading">
      <div>
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] block mb-1.5 text-[#D95800]">{m(locale, "faq")}</span>
        <h2 id="landing-faq-heading" className="text-xl md:text-2xl font-bold tracking-tight text-[#191719]">{m(locale, "faq")}</h2>
      </div>
      <div className="divide-y divide-[#E7EFE8] border-y border-[#E7EFE8]">
        {Array.from({ length: 8 }, (_, index) => index + 1).map((number) => (
          <details key={number} className="group py-4">
            <summary className="cursor-pointer text-sm font-semibold text-[#191719] list-none flex justify-between items-center gap-4">
              <span>{m(locale, `faq${number}q`)}</span>
              <span className="text-[#F36B0B] text-lg font-medium group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
            </summary>
            <p className="text-sm text-[#777477] leading-relaxed mt-3">{m(locale, `faq${number}a`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
