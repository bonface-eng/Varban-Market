import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BookOpen, Download, FileText, ShieldCheck } from "lucide-react";
import { methodologyMetadata, methodologyReferences, methodologySections } from "@/app/lib/public/volatility-methodology";

export const metadata = {
  title: "Synthetic Volatility Index Methodology | Varban Markets",
  description: "Read the Varban Synthetic Market Indices methodology, including the stochastic volatility model, calibration, tick integrity, governance and risk controls.",
  alternates: { canonical: "/markets/volatility-methodology" },
};

export default function VolatilityMethodologyPage() {
  return (
    <main className="min-h-screen bg-[#F7F8FA] text-[#172B45]">
      <header className="border-b border-[#DDE8DF] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Link href="/markets" className="text-sm font-semibold tracking-[0.12em] text-[#172B45]">VARBAN MARKETS</Link>
          <Link href="/markets" className="inline-flex items-center gap-2 text-xs font-semibold text-[#263445] hover:text-[#35B83A]"><ArrowLeft className="h-4 w-4"/> Market registry</Link>
        </div>
      </header>

      <section className="border-b border-[#DDE8DF] bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-[1fr_280px] md:items-end md:py-16">
          <div>
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.28em] text-[#35B83A]">Index methodology & market integrity</p>
            <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-[#172B45] md:text-5xl">{methodologyMetadata.title}</h1>
            <p className="mt-3 text-xl text-[#263445]">{methodologyMetadata.subtitle}</p>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-[#788596]">A public technical specification describing the proposed mathematical model, volatility profiles, random-number integrity, tick publication, monitoring and governance for Varban-generated synthetic volatility indices.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#263445]">
              <span className="border border-[#DDE8DF] px-3 py-2">{methodologyMetadata.documentId}</span>
              <span className="border border-[#DDE8DF] px-3 py-2">Version {methodologyMetadata.version}</span>
              <span className="border border-[#DDE8DF] px-3 py-2">{methodologyMetadata.status}</span>
            </div>
          </div>
          <div className="border border-[#DDE8DF] bg-[#F7FBF7] p-5">
            <FileText className="h-6 w-6 text-[#35B83A]"/>
            <h2 className="mt-4 text-sm font-semibold">Official methodology document</h2>
            <p className="mt-2 text-xs leading-5 text-[#788596]">Download the complete version 1.0 specification as a PDF.</p>
            <a href="/api/public-documents/volatility-methodology" className="mt-5 flex w-full items-center justify-center gap-2 bg-[#35B83A] px-4 py-3 text-xs font-bold text-white hover:bg-[#2CA331]">
              <Download className="h-4 w-4"/> Download PDF
            </a>
            <p className="mt-2 text-[10px] text-[#788596]">PDF Â· Generated from this published methodology</p>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_240px]">
        <article className="min-w-0 space-y-7">
          <section className="border border-[#F3C969] bg-[#FFFAEB] p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#B54708]"/>
              <div>
                <h2 className="text-sm font-semibold text-[#7A2E0E]">Methodology status and instrument identity</h2>
                <p className="mt-2 text-xs leading-6 text-[#7A2E0E]">This is a proposed production standard, not evidence that the VSMI engine is currently deployed, independently audited or approved for real-money trading. Existing Deriv-sourced and Varban demo instruments must retain their actual source labels until they are migrated and validated. VSMI is not Cboe VIX and does not use the Cboe VIX calculation.</p>
              </div>
            </div>
          </section>

          {methodologySections.map((section) => (
            <section key={section.title} id={section.title.toLowerCase().replace(/[^a-z0-9]+/g,"-")} className="border border-[#DDE8DF] bg-white p-5 md:p-7">
              <h2 className="text-base font-semibold text-[#172B45]">{section.title}</h2>
              {section.paragraphs?.map((p,i)=><p key={i} className="mt-3 text-sm leading-7 text-[#263445]">{p}</p>)}
              {section.formulas?.map((formula,i)=><pre key={i} className="mt-3 overflow-x-auto whitespace-pre-wrap border border-[#DDE8DF] bg-[#F7FBF7] p-3 text-xs leading-6 text-[#172B45]">{formula}</pre>)}
              {section.paragraphs2?.map((p,i)=><p key={i} className="mt-3 text-sm leading-7 text-[#263445]">{p}</p>)}
              {section.table && <div className="mt-4 overflow-x-auto"><table className="w-full border-collapse text-left text-xs"><thead><tr>{section.table[0].map((cell,i)=><th key={i} className="border border-[#DDE8DF] bg-[#F0F8F2] px-3 py-2 font-semibold">{cell}</th>)}</tr></thead><tbody>{section.table.slice(1).map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j} className="border border-[#DDE8DF] px-3 py-2 text-[#263445]">{cell}</td>)}</tr>)}</tbody></table></div>}
              {section.bullets && <ul className="mt-3 space-y-2 pl-5 text-sm leading-6 text-[#263445]">{section.bullets.map((item,i)=><li key={i} className="list-disc">{item}</li>)}</ul>}
              {section.note && <p className="mt-4 border-l-2 border-[#35B83A] bg-[#F7FBF7] px-4 py-3 text-xs leading-6 text-[#263445]">{section.note}</p>}
            </section>
          ))}

          <section className="border border-[#DDE8DF] bg-white p-5 md:p-7">
            <h2 className="text-base font-semibold">Technical references</h2>
            <p className="mt-2 text-sm leading-6 text-[#788596]">These publications inform general mathematical concepts. They do not endorse VSMI.</p>
            <ul className="mt-4 space-y-3">{methodologyReferences.map((ref)=><li key={ref.href}><a href={ref.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-[#35B83A] hover:underline">{ref.label}<ArrowUpRight className="h-3.5 w-3.5"/></a></li>)}</ul>
          </section>
        </article>

        <aside className="h-fit border border-[#DDE8DF] bg-white p-5 lg:sticky lg:top-6">
          <BookOpen className="h-5 w-5 text-[#35B83A]"/>
          <h2 className="mt-3 text-sm font-semibold">Document contents</h2>
          <nav className="mt-4 space-y-2">{methodologySections.map((section)=><a key={section.title} href={"#"+section.title.toLowerCase().replace(/[^a-z0-9]+/g,"-")} className="block text-xs leading-5 text-[#788596] hover:text-[#35B83A]">{section.title}</a>)}</nav>
          <div className="mt-5 border-t border-[#DDE8DF] pt-4"><a href="/api/public-documents/volatility-methodology" className="inline-flex items-center gap-2 text-xs font-semibold text-[#35B83A]"><Download className="h-4 w-4"/> Download full PDF</a></div>
        </aside>
      </div>
      <footer className="border-t border-[#DDE8DF] bg-white px-5 py-7 text-center text-[10px] text-[#788596]">Â© {new Date().getFullYear()} Varban Markets. VSMI methodology document {methodologyMetadata.version}.</footer>
    </main>
  );
}
