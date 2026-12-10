'use client';

import { useMemo } from "react";
import Link from "next/link";
import { collection, query, where } from "firebase/firestore";
import { FileCheck, FileText, ExternalLink } from "lucide-react";
import { useFirestore, useCollection } from "@/firebase";
import { certificateFileUrl, type Certificate } from "@/app/lib/company";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";

/**
 * Published certificates and regulatory documents. Only documents an
 * administrator has marked as published are readable by the public
 * (enforced by firestore.rules, not just by this query).
 * Files are uploaded at /admin/certificates.
 */
export function CertificatesSection({ headingLevel = 2, showLinkToAll = false }: { headingLevel?: 2 | 3; showLinkToAll?: boolean }) {
  const db = useFirestore();
  const { locale } = useTranslation();
  const q = useMemo(() => (db ? query(collection(db, "certificates"), where("visible", "==", true)) : null), [db]);
  const { data, loading } = useCollection<Certificate>(q);
  const certs = useMemo(
    () => [...data].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [data]
  );
  const H = headingLevel === 2 ? "h2" : "h3";

  return (
    <section className="rounded-xl bg-white border border-[#E7E3E0] p-7 md:p-9 space-y-6 text-[#191719]" aria-labelledby="certificates-heading">
      <div>
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] block mb-1.5 text-[#D95800]">{m(locale, "documents")}</span>
        <H id="certificates-heading" className="text-xl md:text-2xl font-bold tracking-tight text-[#191719]">{m(locale, "certificates")}</H>
        <p className="text-sm text-[#777477] leading-relaxed mt-2 max-w-3xl">
          {m(locale, "certificatesDesc")}
        </p>
      </div>

      {certs.length > 0 ? (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {certs.map((c) => {
            const isImage = c.fileType?.startsWith("image/");
            const url = certificateFileUrl(c.storageKey);
            return (
              <li key={c.id} className="rounded-xl overflow-hidden border border-[#E7E3E0] bg-[#F7FBF8] flex flex-col">
                <a href={url} target="_blank" rel="noopener noreferrer" className="block bg-white border-b border-[#E7E3E0] h-40 overflow-hidden" aria-label={`Open ${c.title}`}>
                  {isImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt={`${c.title}, issued by ${c.issuer}`} loading="lazy" className="w-full h-full object-contain" />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center text-[#777477]">
                      <FileText className="w-10 h-10" aria-hidden="true" />
                    </span>
                  )}
                </a>
                <div className="p-5 space-y-2 flex-1 flex flex-col">
                  <h3 className="text-sm font-semibold text-[#191719]">{c.title}</h3>
                  <dl className="text-xs text-[#777477] space-y-1">
                    <div className="flex gap-2"><dt className="font-semibold text-[#191719] w-24 shrink-0">{m(locale, "issuedBy")}</dt><dd>{c.issuer}</dd></div>
                    {c.jurisdiction && <div className="flex gap-2"><dt className="font-semibold text-[#191719] w-24 shrink-0">{m(locale, "jurisdiction")}</dt><dd>{c.jurisdiction}</dd></div>}
                    {c.referenceNumber && <div className="flex gap-2"><dt className="font-semibold text-[#191719] w-24 shrink-0">{m(locale, "reference")}</dt><dd className="font-mono">{c.referenceNumber}</dd></div>}
                    {c.issuedAt && <div className="flex gap-2"><dt className="font-semibold text-[#191719] w-24 shrink-0">{m(locale, "issued")}</dt><dd>{c.issuedAt}</dd></div>}
                  </dl>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="mt-auto pt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#D95800] hover:underline">
                    {m(locale, "viewDocument")} <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        !loading && (
          <p className="flex items-start gap-3 text-sm text-[#777477] rounded-xl border border-dashed border-[#E7E3E0] p-5">
            <FileCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#F36B0B]" aria-hidden="true" />
            <span>
              {m(locale, "noDocuments")}{" "}
              <Link href="/contact" className="text-[#D95800] font-semibold hover:underline">support</Link>.
            </span>
          </p>
        )
      )}

      {showLinkToAll && (
        <Link href="/about/licenses" className="inline-block text-xs font-semibold text-[#D95800] hover:underline">
          {m(locale, "companyDocuments")}
        </Link>
      )}
    </section>
  );
}
