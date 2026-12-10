import { jsPDF } from "jspdf";
import { methodologyMetadata, methodologySections, methodologyReferences } from "@/app/lib/public/volatility-methodology";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function ascii(value: string) {
  return value.normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/κ/g, "kappa").replace(/θ/g, "theta").replace(/ξ/g, "xi")
    .replace(/ρ/g, "rho").replace(/μ/g, "mu").replace(/λ/g, "lambda")
    .replace(/Δ/g, "Delta").replace(/√/g, "sqrt").replace(/ᵥ/g, "v")
    .replace(/ₛ/g, "s").replace(/ᴶ/g, "J").replace(/−/g, "-")
    .replace(/×/g, "x").replace(/Σ/g, "Sum").replace(/≥/g, ">=")
    .replace(/≤/g, "<=").replace(/’/g, "'").replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-").replace(/•/g, "-").replace(/[^\x20-\x7E]/g, "");
}

export async function GET() {
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const pageWidth = 210, left = 18, right = 18, usable = pageWidth - left - right;
  let y = 22;
  const bottom = 280;
  const addPage = () => { pdf.addPage(); y = 20; };
  const ensure = (height: number) => { if (y + height > bottom) addPage(); };
  const paragraph = (text: string, size = 9, leading = 4.6) => {
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(size); pdf.setTextColor(55, 65, 81);
    const lines = pdf.splitTextToSize(ascii(text), usable);
    ensure(lines.length * leading + 3);
    pdf.text(lines, left, y); y += lines.length * leading + 3;
  };
  const heading = (text: string) => {
    ensure(14); y += 4; pdf.setFont("helvetica", "bold"); pdf.setFontSize(13);
    pdf.setTextColor(16, 42, 67); pdf.text(ascii(text), left, y); y += 7;
  };
  const smallHeading = (text: string) => {
    ensure(11); y += 2; pdf.setFont("helvetica", "bold"); pdf.setFontSize(10);
    pdf.setTextColor(36, 59, 83); pdf.text(ascii(text), left, y); y += 5;
  };
  const bullet = (text: string) => paragraph("- " + text, 8.5, 4.4);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(10); pdf.setTextColor(0, 85, 204);
  pdf.text("SKYDALE GLOBAL MARKET", left, y); y += 18;
  pdf.setFontSize(24); pdf.setTextColor(16, 42, 67);
  pdf.text("Synthetic Market Indices", left, y); y += 11;
  pdf.setFontSize(17); pdf.setTextColor(72, 101, 129);
  pdf.text("Synthetic Volatility Index Methodology", left, y); y += 12;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(72, 101, 129);
  pdf.text("VSMI | " + methodologyMetadata.documentId + " | Version " + methodologyMetadata.version, left, y); y += 12;
  pdf.setDrawColor(217, 226, 236); pdf.rect(left, y, usable, 26);
  pdf.setFontSize(8); pdf.setTextColor(55, 65, 81);
  pdf.text(["STATUS: Proposed production standard", "OWNER: Skydale Global Market - Index Methodology & Market Integrity", "SCOPE: Varban-generated synthetic reference-price series"], left + 4, y + 6);
  y += 34;
  paragraph("IMPORTANT: This is a public methodology design specification. It does not certify that the VSMI engine is deployed, independently audited, licensed or approved for real-money trading. Production activation requires all controls in Section 13.", 8.5);
  methodologySections.forEach((section) => {
    heading(section.title);
    section.paragraphs?.forEach((p) => paragraph(p));
    section.formulas?.forEach((f) => {
      const lines = pdf.splitTextToSize(ascii(f), usable - 8);
      ensure(lines.length * 4.6 + 7);
      pdf.setFillColor(248, 250, 252); pdf.setDrawColor(228, 231, 236);
      pdf.rect(left, y - 3, usable, lines.length * 4.6 + 6, "FD");
      pdf.setFont("courier", "normal"); pdf.setFontSize(8); pdf.setTextColor(16, 24, 40);
      pdf.text(lines, left + 4, y + 1); y += lines.length * 4.6 + 7;
    });
    section.paragraphs2?.forEach((p) => paragraph(p));
    if (section.table) {
      section.table.forEach((row, index) => {
        const rowText = row.join("     |     ");
        const lines = pdf.splitTextToSize(ascii(rowText), usable - 8);
        ensure(lines.length * 4.5 + 5);
        if (index === 0) pdf.setFillColor(230, 238, 247); else pdf.setFillColor(255, 255, 255);
        pdf.rect(left, y - 3, usable, lines.length * 4.5 + 5, "F");
        pdf.setFont("helvetica", index === 0 ? "bold" : "normal"); pdf.setFontSize(8); pdf.setTextColor(36, 59, 83);
        pdf.text(lines, left + 4, y); y += lines.length * 4.5 + 5;
      });
    }
    section.bullets?.forEach(bullet);
    if (section.note) paragraph("NOTE: " + section.note, 8.2);
  });
  heading("Technical references");
  methodologyReferences.forEach((ref) => paragraph(ref.label + " - " + ref.href, 8));
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page); pdf.setDrawColor(217, 226, 236); pdf.line(left, 285, pageWidth - right, 285);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(7); pdf.setTextColor(98, 125, 152);
    pdf.text("SKYDALE GLOBAL MARKET | VSMI-MTH-001 | VERSION 1.0", left, 290);
    pdf.text("Page " + page + " of " + pages, pageWidth - right, 290, { align: "right" });
  }
  const bytes = new Uint8Array(pdf.output("arraybuffer"));
  return new Response(bytes, { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="varban-synthetic-volatility-methodology-v1.pdf"',
    "Cache-Control": "public, max-age=3600, s-maxage=3600",
  }});
}
