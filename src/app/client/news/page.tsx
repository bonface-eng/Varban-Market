'use client';

/**
 * @fileOverview News Hub Workspace.
 * Professional financial news feed with integrated category filters and internal reading conduit.
 */

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { 
  Newspaper, 
  Search, 
  Loader2, 
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Globe,
  Filter
} from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { clientCopy as c } from "@/app/lib/client-copy";
import { cn } from "@/app/lib/utils";
import PageTutorial, { TutorialStep } from "@/components/shared/PageTutorial";

interface NewsItem {
  uuid: string;
  title: string;
  published_at: string;
  publisher: string;
  description?: string;
  url?: string;
  image?: string;
  category?: string[];
}



export default function NewsHubPage() {
  const { t, locale } = useTranslation();
  const CATEGORIES = [
    { id: 'all', label: m(locale, 'globalFeed') },
    { id: 'forex', label: t('landing.nav.forex') },
    { id: 'crypto', label: t('landing.nav.crypto') },
    { id: 'stocks', label: m(locale, 'equities') },
    { id: 'business', label: m(locale, 'business') },
    { id: 'politics', label: m(locale, 'geopolitics') },
    { id: 'commodity', label: t('landing.nav.commodities') }
  ];
  const [news, setNews] = useState<NewsItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState('all');

  const loadNews = useCallback(async (query?: string, category?: string, silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);
    setError(null);
    
    try {
      const queryStr = query ? `query=${encodeURIComponent(query)}` : '';
      const catStr = category && category !== 'all' ? `category=${category}` : '';
      const params = [queryStr, catStr].filter(Boolean).join('&');
      
      const endpoint = `/api/news${params ? `?${params}` : ''}`;
      const res = await fetch(endpoint);
      const json = await res.json();
      
      if (!res.ok) {
        setError({ 
          code: json.status || res.status.toString(), 
          message: json.msg || "Unable to synchronize news feed." 
        });
      } else {
        setNews(json.data || []);
      }
    } catch (err) {
      setError({ 
        code: "500", 
        message: "Network handshake interrupted. Check your connectivity." 
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNews(undefined, activeCategory);
  }, [activeCategory, loadNews]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadNews(searchQuery.trim() || undefined, activeCategory);
  };

  const tutorialSteps: TutorialStep[] = [
    {
      selector: "#tour-news-banner",
      title: c(locale, "newsLiveTitle"),
      description: c(locale, "newsLiveDesc")
    },
    {
      selector: "#tour-news-categories",
      title: c(locale, "newsSectorTitle"),
      description: c(locale, "newsSectorDesc")
    }
  ];

  return (
    <AuthedLayout 
      title={t('nav.news')} 
      subtitle={c(locale, "newsSubtitle")}
    >
      <PageTutorial steps={tutorialSteps} storageKey="varban_news_tutorial" />

      <div className="space-y-6 max-w-6xl mx-auto pb-12">
        
        <div id="tour-news-banner" className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#6B7280]">
            <span>{m(locale, "liveMarketHeadlines")}</span>
            {isRefreshing && (
              <span className="flex items-center gap-1.5 text-[10px] bg-[#0055FF]/10 text-[#0055FF] px-2 py-0.5 rounded-full font-semibold">
                <RefreshCw className="w-2.5 h-2.5 animate-spin" /> {c(locale, "updating")}
              </span>
            )}
          </div>
          <button
            onClick={() => loadNews(searchQuery, activeCategory)}
            disabled={isLoading || isRefreshing}
            className="px-4 py-2 bg-[#0055FF] hover:bg-[#0044CC] text-white text-xs font-semibold transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")} />
            <span>{m(locale, "refresh")}</span>
          </button>
        </div>

        {/* Categories Bar */}
        <div id="tour-news-categories" className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
          <div className="flex items-center gap-2 pr-4 border-r border-[#E4E4E4] mr-2 shrink-0">
             <Filter className="w-3.5 h-3.5 text-[#6B7280]" />
             <span className="text-[9px] font-bold uppercase text-[#6B7280] tracking-widest">{c(locale, "newsSectors")}</span>
          </div>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "px-4 py-2 text-[10px] font-bold uppercase tracking-wider border transition-all whitespace-nowrap",
                activeCategory === cat.id 
                  ? "bg-[#0A0A0A] text-white border-[#0A0A0A] shadow-sm" 
                  : "bg-white text-[#6B7280] border-[#E4E4E4] hover:bg-[#F7F7F5] hover:text-[#0A0A0A]"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <Card className="bg-white border-[#E4E4E4] p-4 shadow-sm">
          <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
              <input 
                type="text" 
                placeholder={c(locale, "newsSearch")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-[#F7F7F5] border border-[#E4E4E4] text-xs focus:outline-none focus:border-[#0055FF]"
              />
            </div>
            <button 
              type="submit" 
              className="px-8 py-3 bg-[#0A0A0A] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#0055FF] transition-colors"
            >
              {c(locale, "updateSearch")}
            </button>
          </form>
        </Card>

        {error ? (
          <Card className="p-12 border-dashed border-2 bg-white flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-12 h-12 bg-[#C43D3D]/10 border border-[#C43D3D] flex items-center justify-center rounded-none">
              <AlertTriangle className="w-6 h-6 text-[#C43D3D]" />
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "syncInterrupted")}</h3>
              <p className="text-xs text-[#6B7280] mt-2 max-w-md mx-auto">{c(locale, "newsSyncInterrupted")}</p>
            </div>
            <button 
              onClick={() => loadNews(searchQuery, activeCategory)}
              className="px-6 py-2 bg-[#0A0A0A] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#0055FF] transition-colors"
            >
              {c(locale, "retry")}
            </button>
          </Card>
        ) : isLoading ? (
          <div className="py-24 flex flex-col items-center justify-center space-y-4">
            <Loader2 className="w-8 h-8 text-[#0055FF] animate-spin" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#6B7280]">{m(locale, "loadingMarketNews")}</span>
          </div>
        ) : news.length === 0 ? (
          <Card className="p-20 text-center border-dashed border-2 bg-white">
            <Newspaper className="w-12 h-12 text-[#E4E4E4] mx-auto mb-4 opacity-20" />
            <h3 className="text-sm font-bold uppercase tracking-widest text-[#0A0A0A]">{m(locale, "noNews")}</h3>
            <p className="text-[10px] text-[#6B7280] uppercase mt-1">{m(locale, "widenSearch")}</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {news.map((item) => (
              <Card key={item.uuid} className="bg-white border-[#E4E4E4] p-6 hover:border-[#0055FF] transition-all group shadow-sm">
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="lg:w-48 shrink-0 border-b lg:border-b-0 lg:border-r border-[#E4E4E4] pb-4 lg:pb-0 lg:pr-6">
                    <div className="space-y-3">
                      <div className="flex flex-col">
                        <span className="text-[9px] font-bold uppercase text-[#6B7280] tracking-widest">{m(locale, "source")}</span>
                        <span className="text-xs font-bold text-[#0A0A0A] truncate">{item.publisher}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[9px] font-bold uppercase text-[#6B7280] tracking-widest">{m(locale, "time")}</span>
                        <span className="text-xs font-mono text-[#0A0A0A]">{new Date(item.published_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div className="flex items-center gap-1 pt-1">
                         <Globe className="w-2.5 h-2.5 text-[#0055FF]" />
                         <span className="text-[8px] font-bold uppercase text-[#0055FF]">{m(locale, "verifiedFeed")}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex-grow space-y-3">
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {(item.category || ['Market Update']).slice(0, 3).map((cat) => (
                        <span key={cat} className="px-1.5 py-0.5 bg-[#F7F7F5] border border-[#E4E4E4] text-[8px] font-bold uppercase text-[#6B7280]">
                          {cat.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                    <h2 className="text-lg font-bold text-[#0A0A0A] leading-tight group-hover:text-[#0055FF] transition-colors line-clamp-2">{item.title}</h2>
                    <p className="text-[11px] text-[#6B7280] line-clamp-2 leading-relaxed">{item.description}</p>
                    <div className="flex items-center justify-end mt-4 pt-4 border-t border-[#F7F7F5]">
                      <Link href={`/client/news/${item.uuid}`} className="text-[10px] font-bold uppercase tracking-widest bg-[#0A0A0A] text-white px-4 py-2 hover:bg-[#0055FF] transition-all flex items-center gap-2 shadow-sm">
                        <span>{m(locale, "analyzeReport")}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AuthedLayout>
  );
}
