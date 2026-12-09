"use client";

import Link from "next/link";
import { useState } from "react";

export const CURRENT_TERMS_VERSION = "2026-11-18";
export const REGISTRATION_LEGAL_DOCUMENTS = [
  "/terms", "/terms/privacy", "/terms/risk-disclosure", "/terms/aml-kyc",
  "/terms/trading-rules", "/terms/fees", "/terms/complaints", "/terms/market-data",
] as const;

export default function RegistrationTermsConsent({ onChange, showReminder = false }: { onChange: (accepted: boolean) => void; showReminder?: boolean }) {
  const [checked, setChecked] = useState(false);

  const handleChange = (accepted: boolean) => {
    setChecked(accepted);
    onChange(accepted);
  };

  return (
    <section className="space-y-2.5 border-t border-[#DDE8DF] pt-4" aria-label="Legal terms acceptance">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#172B45]">Legal agreement</p>
        <Link href="/terms" className="text-[11px] font-semibold text-[#35B83A] underline underline-offset-2 hover:text-[#003DB8]">
          View legal documents
        </Link>
      </div>
      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#DDE8DF] bg-white p-3 transition-colors hover:border-[#AEB9CC]">
        <input type="checkbox" checked={checked} onChange={event => handleChange(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#35B83A]" aria-label="I agree to the legal documents" />
        <span className="text-[11px] leading-snug text-[#263445]">
          I have read and agree to the Terms of Service and the applicable legal policies.
        </span>
      </label>
      {showReminder && (
        <p role="alert" className="text-[11px] font-medium text-[#A15C00]">
          Required to create your account. Tick this box after reviewing the legal documents.
        </p>
      )}
    </section>
  );
}
