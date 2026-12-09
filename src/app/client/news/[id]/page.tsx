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
          <Loader2 className="w-8 h-8 text-[#35B83A] animate-spin" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#788596]">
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
          <ShieldCheck className="w-12 h-12 text-[#DDE8DF] mx-auto mb-4 opacity-20" />
          <h2 className="text-sm font-bold uppercase tracking-widest text-[#172B45]">{c(locale, "newsNotFound")}</h2>
          <p className="text-xs text-[#788596] mt-2 leading-relaxed">
            The requested intelligence token does not exist in the current session domain. The record may have expired or was purged during system maintenance.
          </p>
          <button 
            onClick={() => router.push('/client/news')}
            className="mt-6 text-[10px] font-bold text-[#35B83A] uppercase tracking-widest underline"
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
            className="inline-flex items-center space-x-2 text-[10px] font-bold uppercase tracking-widest text-[#788596] hover:text-[#172B45] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{c(locale, "newsBack")}</span>
          </Link>
          
          <div className="flex items-center space-x-4">
            <button className="text-[10px] font-bold uppercase tracking-widest text-[#788596] hover:text-[#35B83A] flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5" />
              <span>{c(locale, "newsShare")}</span>
            </button>
          </div>
        </div>

        {/* Article Header */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {(article.category || ['General']).map((cat: string) => (
              <span key={cat} className="px-2 py-0.5 bg-[#35B83A]/5 border border-[#35B83A]/20 text-[8px] font-bold uppercase text-[#35B83A] tracking-widest">
                {cat.replace('_', ' ')}
              </span>
            ))}
          </div>
          
          <h1 className="text-3xl md:text-5xl font-bold uppercase tracking-tight text-[#172B45] leading-[1.1] font-display">
            {article.title}
          </h1>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-6 border-b border-[#DDE8DF] pb-8">
            <div className="flex items-center space-x-8">
              <div className="space-y-1.5">
                <span className="text-[9px] font-bold text-[#788596] uppercase tracking-[0.15em] block">{c(locale, "newsSource")}</span>
                <div className="flex items-center gap-2">
                   <div className="w-6 h-6 bg-[#172B45] text-white flex items-center justify-center font-bold text-[10px]">
                      {article.publisher.charAt(0)}
                   </div>
                   <span className="text-xs font-bold text-[#172B45]">{article.publisher}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-[9px] font-bold text-[#788596] uppercase tracking-[0.15em] block">{c(locale, "newsPublished")}</span>
                <div className="flex items-center gap-2 text-[#172B45]">
                  <Calendar className="w-3.5 h-3.5 text-[#788596]" />
                  <span className="text-xs font-mono font-bold">
                    {new Date(article.published_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 bg-[#F0F8F2] p-3 border border-[#DDE8DF]">
               <Globe className="w-5 h-5 text-[#35B83A]" />
               <div className="text-right">
                  <span className="text-[8px] font-bold text-[#788596] uppercase tracking-widest block">{c(locale, "newsCategory")}</span>
                  <span className="text-[9px] font-mono font-bold text-[#172B45]">{c(locale, "newsSecureRelay").toUpperCase()}</span>
               </div>
            </div>
          </div>
        </div>

        {/* Article Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-8 space-y-8">
            {article.image && article.image !== 'None' && (
              <div className="relative aspect-video bg-[#F0F8F2] border border-[#DDE8DF] overflow-hidden shadow-sm group">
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
              
              <div className="mt-12 p-8 bg-white border-2 border-[#172B45] space-y-6 relative">
                <div className="absolute -top-3 left-6 px-3 bg-[#172B45] text-white text-[9px] font-bold uppercase tracking-[0.2em]">
                  Audit Trace
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-[10px] text-[#788596] font-mono">
                  <div className="space-y-1">
                    <span className="block uppercase font-bold text-[#172B45]">{c(locale, "newsToken")}</span>
                    <span className="break-all">{article.uuid}</span>
                  </div>
                  <div className="space-y-1">
                    <span className="block uppercase font-bold text-[#172B45]">{c(locale, "newsUpdated")}</span>
                    <span>{article.syncedAt || 'Real-time Synchronized'}</span>
                  </div>
                </div>
                <div className="pt-4 border-t border-[#DDE8DF] flex items-center gap-2">
                   <ShieldCheck className="w-4 h-4 text-[#35B83A]" />
                   <span className="text-[9px] font-bold uppercase text-[#35B83A]">{c(locale, "newsValidation")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar Tools */}
          <div className="lg:col-span-4 space-y-6">
            <Card className="bg-white border-[#DDE8DF] p-6 shadow-sm space-y-6 border-t-4 border-t-[#35B83A]">
              <div className="flex items-center space-x-2 text-[#172B45]">
                <BarChart2 className="w-4 h-4 text-[#35B83A]" />
                <h3 className="text-xs font-bold uppercase tracking-widest">{c(locale, "newsTradeContext")}</h3>
              </div>
              <p className="text-[11px] text-[#788596] leading-relaxed">
                Significant headlines can trigger immediate volatility in synthetic and derivative sectors. Open the terminal to execute trades based on this report.
              </p>
              <div className="pt-4 border-t border-[#F0F8F2]">
                <Link 
                  href="/client/terminal"
                  className="w-full py-4 bg-[#172B45] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#35B83A] transition-all flex items-center justify-center gap-2 shadow-md"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{c(locale, "newsOpenMarket")}</span>
                </Link>
              </div>
            </Card>

            <Card className="bg-[#F0F8F2] border-[#DDE8DF] p-6 space-y-4 shadow-sm">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#172B45]">{c(locale, "newsProof")}</h3>
              <p className="text-[10px] text-[#788596] leading-relaxed">
                Review the complete documentation and raw evidence at the official publisher domain.
              </p>
              <Link 
                href={article.url || '#'} 
                target="_blank"
                className="w-full flex items-center justify-center gap-2 py-3 border border-[#DDE8DF] bg-white text-[9px] font-bold text-[#172B45] uppercase tracking-widest hover:bg-[#F0F8F2] transition-all"
              >
                <span>{c(locale, "newsExternal")}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </Card>

            <div className="p-4 bg-[#F0F8F2] border border-[#DDE8DF] flex items-start gap-3">
               <ShieldCheck className="w-4 h-4 text-[#35B83A] shrink-0" />
               <p className="text-[9px] text-[#788596] uppercase font-bold leading-relaxed">
                  Deterministic Data Node verified. Report origin strictly audited for financial market relevance.
               </p>
            </div>
          </div>
        </div>

      </div>
    </AuthedLayout>
  );
}
