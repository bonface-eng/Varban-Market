'use client';

/**
 * @fileOverview Market Intelligence Report Workspace.
 * Displays high-precision article analysis from the persisted news archive.
 */

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import {
  ArrowLeft,
  Clock,
  Globe,
  ExternalLink,
  ShieldCheck,
  Share2,
  BarChart2,
  FileText,
  Loader2,
  Calendar,
  User
} from "lucide-react";
import { useFirestore, useDoc } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { clientCopy as c } from "@/app/lib/client-copy";
import { cn } from "@/app/lib/utils";

export default function NewsReportPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const id = resolvedParams.id;
  const db = useFirestore();
  const router = useRouter();
  const { formatDate, locale } = useTranslation();

  const { data: article, loading } = useDoc<any>(db, id ? `news_cache/${id}` : null);

  if (loading) {
    return (
      <AuthedLayout title={c(locale, "newsAnalysisTitle")} subtitle={c(locale, "newsLoadingSubtitle")}>
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <Loader2 className="w-8 h-8 text-[#F36B0B] animate-spin" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#777477]">
            Accessing Persisted Ledger...
          </span>
        </div>
      </AuthedLayout>
    );
  }

  if (!article) {
    return (
      <AuthedLayout title={c(locale, "newsFailed")} subtitle={c(locale, "newsFailed")}>
        <Card className="max-w-2xl mx-auto p-12 text-center border-dashed border-2 bg-white">
          <ShieldCheck className="w-12 h-12 text-[#E7E3E0] mx-auto mb-4 opacity-20" />
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#191719]">{c(locale, "newsNotFound")}</h2>
          <p className="text-xs text-[#777477] mt-2 leading-relaxed">
            The requested intelligence token does not exist in the current session domain. The record may have expired or was purged during system maintenance.
          </p>
          <button
            onClick={() => router.push('/client/news')}
            className="mt-6 text-[10px] font-bold text-[#F36B0B] uppercase tracking-widest underline"
          >
            Return to News Hub
          </button>
        </Card>
      </AuthedLayout>
    );
  }

  return (
    <AuthedLayout
      title={c(locale, "newsReportTitle")}
      subtitle={`Impact Analysis: ${article.uuid.substring(0, 8).toUpperCase()}`}
    >
      <div className="max-w-4xl mx-auto space-y-8 pb-20">

        {/* Navigation & Actions */}
        <div className="flex justify-between items-center">
          <Link
            href="/client/news"
            className="inline-flex items-center space-x-2 text-[10px] font-bold uppercase tracking-widest text-[#777477] hover:text-[#191719] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{c(locale, "newsBack")}</span>
          </Link>

          <div className="flex items-center space-x-4">
            <button className="text-[10px] font-bold uppercase tracking-widest text-[#777477] hover:text-[#F36B0B] flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5" />
              <span>{c(locale, "newsShare")}</span>
            </button>
          </div>
        </div>

        {/* Article Header */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {(article.category || ['General']).map((cat: string) => (
              <span key={cat} className="px-2 py-0.5 bg-[#F36B0B]/5 border border-[#F36B0B]/20 text-[8px] font-bold uppercase text-[#F36B0B] tracking-widest">
                {cat.replace('_', ' ')}
              </span>
            ))}
          </div>

          <h1 className="text-3xl md:text-5xl font-bold uppercase tracking-tight text-[#191719] leading-[1.1] font-display">
            {article.title}
          </h1>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-6 border-b border-[#E7E3E0] pb-8">
            <div className="flex items-center space-x-8">
              <div className="space-y-1.5">
                <span className="text-[9px] font-bold text-[#777477] uppercase tracking-[0.15em] block">{c(locale, "newsSource")}</span>
                <div className="flex items-center gap-2">
                   <div className="w-6 h-6 bg-[#191719] text-white flex items-center justify-center font-bold text-[10px]">
                      {article.publisher.charAt(0)}
                   </div>
                   <span className="text-xs font-bold text-[#191719]">{article.publisher}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-[9px] font-bold text-[#777477] uppercase tracking-[0.15em] block">{c(locale, "newsPublished")}</span>
                <div className="flex items-center gap-2 text-[#191719]">
                  <Calendar className="w-3.5 h-3.5 text-[#777477]" />
                  <span className="text-xs font-mono font-bold">
                    {new Date(article.published_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 bg-[#F8F4EF] p-3 border border-[#E7E3E0]">
               <Globe className="w-5 h-5 text-[#F36B0B]" />
               <div className="text-right">
                  <span className="text-[8px] font-bold text-[#777477] uppercase tracking-widest block">{c(locale, "newsCategory")}</span>
                  <span className="text-[9px] font-mono font-bold text-[#191719]">{c(locale, "newsSecureRelay").toUpperCase()}</span>
               </div>
            </div>
          </div>
        </div>

        {/* Article Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-8 space-y-8">
            {article.image && article.image !== 'None' && (
              <div className="relative aspect-video bg-[#F8F4EF] border border-[#E7E3E0] overflow-hidden shadow-sm group">
                <img
                  src={article.image}
                  alt={article.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>
            )}

            <div className="space-y-6">
              <p className="text-lg text-[#333333] leading-relaxed font-medium">
                {article.description || "The requested summary for this market intelligence report is currently being synchronized. Access the full authoritative source below for immediate analysis."}
              </p>

              <div className="mt-12 p-8 bg-white border-2 border-[#191719] space-y-6 relative">
                <div className="absolute -top-3 left-6 px-3 bg-[#191719] text-white text-[9px] font-bold uppercase tracking-[0.2em]">
                  Audit Trace
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-[10px] text-[#777477] font-mono">
                  <div className="space-y-1">
                    <span className="block uppercase font-bold text-[#191719]">{c(locale, "newsToken")}</span>
                    <span className="break-all">{article.uuid}</span>
                  </div>
                  <div className="space-y-1">
                    <span className="block uppercase font-bold text-[#191719]">{c(locale, "newsUpdated")}</span>
                    <span>{article.syncedAt || 'Real-time Synchronized'}</span>
                  </div>
                </div>
                <div className="pt-4 border-t border-[#E7E3E0] flex items-center gap-2">
                   <ShieldCheck className="w-4 h-4 text-[#F36B0B]" />
                   <span className="text-[9px] font-bold uppercase text-[#F36B0B]">{c(locale, "newsValidation")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar Tools */}
          <div className="lg:col-span-4 space-y-6">
            <Card className="bg-white border-[#E7E3E0] p-6 shadow-sm space-y-6 border-t-4 border-t-[#F36B0B]">
              <div className="flex items-center space-x-2 text-[#191719]">
                <BarChart2 className="w-4 h-4 text-[#F36B0B]" />
                <h3 className="text-xs font-bold uppercase tracking-widest">{c(locale, "newsTradeContext")}</h3>
              </div>
              <p className="text-[11px] text-[#777477] leading-relaxed">
                Significant headlines can trigger immediate volatility in synthetic and derivative sectors. Open the terminal to execute trades based on this report.
              </p>
              <div className="pt-4 border-t border-[#F8F4EF]">
                <Link
                  href="/client/terminal"
                  className="w-full py-4 bg-[#191719] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#F36B0B] transition-all flex items-center justify-center gap-2 shadow-md"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{c(locale, "newsOpenMarket")}</span>
                </Link>
              </div>
            </Card>

            <Card className="bg-[#F8F4EF] border-[#E7E3E0] p-6 space-y-4 shadow-sm">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#191719]">{c(locale, "newsProof")}</h3>
              <p className="text-[10px] text-[#777477] leading-relaxed">
                Review the complete documentation and raw evidence at the official publisher domain.
              </p>
              <Link
                href={article.url || '#'}
                target="_blank"
                className="w-full flex items-center justify-center gap-2 py-3 border border-[#E7E3E0] bg-white text-[9px] font-bold text-[#191719] uppercase tracking-widest hover:bg-[#F8F4EF] transition-all"
              >
                <span>{c(locale, "newsExternal")}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </Card>

            <div className="p-4 bg-[#F8F4EF] border border-[#E7E3E0] flex items-start gap-3">
               <ShieldCheck className="w-4 h-4 text-[#F36B0B] shrink-0" />
               <p className="text-[9px] text-[#777477] uppercase font-bold leading-relaxed">
                  Deterministic Data Node verified. Report origin strictly audited for financial market relevance.
               </p>
            </div>
          </div>
        </div>

      </div>
    </AuthedLayout>
  );
}
