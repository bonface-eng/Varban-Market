"use client";

import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";

export function LandingFaq() {
  const { locale } = useTranslation();
  return (
    <section className="bg-white border border-[#E4E4E4] p-8 md:p-10 space-y-5 text-[#0A0A0A]" aria-labelledby="landing-faq-heading">
      <div>
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] block mb-1 text-[#0055FF]">{m(locale, "faq")}</span>
        <h2 id="landing-faq-heading" className="text-xl md:text-2xl font-bold uppercase tracking-tight">{m(locale, "faq")}</h2>
      </div>
      <div className="divide-y divide-[#E4E4E4] border-y border-[#E4E4E4]">
        {Array.from({ length: 8 }, (_, index) => index + 1).map((number) => (
          <details key={number} className="group py-4">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-[#0A0A0A] list-none flex justify-between gap-4">
              <span>{m(locale, `faq${number}q`)}</span>
              <span className="text-[#0055FF] group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
            </summary>
            <p className="text-xs text-[#6B7280] leading-relaxed mt-3">{m(locale, `faq${number}a`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
