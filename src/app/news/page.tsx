'use client';

/**
 * @fileOverview News Hub Workspace.
 * Professional financial news feed with integrated category filters and internal reading conduit.
 */

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import AuthedLayout from "@/components/layout/AdaptiveLayout";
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
import { cn } from "@/app/lib/utils";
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

const CATEGORIES = [
  { id: 'all', label: 'Global Feed' },
  { id: 'forex', label: 'Forex' },
  { id: 'crypto', label: 'Digital Assets' },
  { id: 'stocks', label: 'Equities' },
  { id: 'business', label: 'Business' },
  { id: 'politics', label: 'Geopolitics' },
  { id: 'commodity', label: 'Commodities' }
];

export default function NewsHubPage() {
  const { t } = useTranslation();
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

  return (
    <AuthedLayout ownHeading
      title={t('nav.news')}
      subtitle="Institutional Market Intelligence Hub"
    >


      <div className="space-y-6 max-w-6xl mx-auto pb-12">

        <div className="rounded-xl p-6 bg-white border border-[#DDE8DF] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#248F29]">Market Intelligence</span>
              {isRefreshing && (
                <span className="flex items-center gap-1.5 text-[11px] bg-[#E7F7E8] text-[#248F29] px-2.5 py-0.5 rounded-full font-semibold">
                  <RefreshCw className="w-3 h-3 animate-spin" /> Syncing
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#172B45]">Global trading feed</h1>
          </div>
          <button
            onClick={() => loadNews(searchQuery, activeCategory)}
            disabled={isLoading || isRefreshing}
            className="rounded-lg px-4 py-2 bg-[#F7FBF8] hover:bg-[#E7F7E8] text-[#172B45] text-xs font-semibold transition-colors flex items-center gap-2 border border-[#DDE8DF] disabled:opacity-50"
          >
            <RefreshCw className={cn("w-3.5 h-3.5 text-[#35B83A]", isRefreshing && "animate-spin")} />
            <span>Refresh feed</span>
          </button>
        </div>

        {/* Categories Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
          <div className="flex items-center gap-2 pr-4 border-r border-[#DDE8DF] mr-1 shrink-0">
             <Filter className="w-3.5 h-3.5 text-[#788596]" />
             <span className="text-xs font-semibold text-[#788596]">Sectors:</span>
          </div>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "rounded-lg px-3.5 py-2 text-xs font-semibold border transition-all whitespace-nowrap",
                activeCategory === cat.id
                  ? "bg-[#35B83A] text-white border-[#35B83A]"
                  : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F7FBF8] hover:text-[#172B45]"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <Card className="bg-white border-[#DDE8DF] p-4">
          <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#788596]" />
              <input
                type="text"
                placeholder="Search asset intelligence (e.g. BTC, EUR, Oil)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg pl-10 pr-4 py-2.5 bg-[#F7FBF8] border border-[#DDE8DF] text-sm text-[#172B45] focus:outline-none focus:border-[#35B83A]"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg px-6 py-2.5 bg-[#35B83A] text-white text-sm font-semibold hover:bg-[#2CA331] transition-colors"
            >
              Search
            </button>
          </form>
        </Card>

        {error ? (
          <Card className="p-10 border-dashed bg-white flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-12 h-12 bg-[#FDF2F3] border border-[#F3D1D4] flex items-center justify-center rounded-xl">
              <AlertTriangle className="w-6 h-6 text-[#DC2626]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#172B45]">Sync interrupted</h3>
              <p className="text-sm text-[#788596] mt-1.5 max-w-md mx-auto">{error.message}</p>
            </div>
            <button
              onClick={() => loadNews(searchQuery, activeCategory)}
              className="rounded-lg px-5 py-2.5 bg-[#35B83A] text-white text-xs font-semibold hover:bg-[#2CA331] transition-colors"
            >
              Retry connection
            </button>
          </Card>
        ) : isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-7 h-7 text-[#35B83A] animate-spin" />
            <span className="text-xs font-medium text-[#788596]">Loading market news...</span>
          </div>
        ) : news.length === 0 ? (
          <Card className="p-16 text-center border-dashed bg-white">
            <Newspaper className="w-10 h-10 text-[#DDE8DF] mx-auto mb-3" />
            <h3 className="text-base font-semibold text-[#172B45]">No articles found</h3>
            <p className="text-sm text-[#788596] mt-1">Try broadening your search query or selecting another sector.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {news.map((item) => (
              <Card key={item.uuid} className="bg-white border-[#DDE8DF] p-6 hover:border-[#35B83A]/50 transition-all group">
                <div className="flex flex-col lg:flex-row gap-6">
                  <div className="lg:w-48 shrink-0 border-b lg:border-b-0 lg:border-r border-[#E7EFE8] pb-4 lg:pb-0 lg:pr-6">
                    <div className="space-y-2.5">
                      <div className="flex flex-col">
                        <span className="text-[11px] font-medium text-[#788596]">Source</span>
                        <span className="text-xs font-semibold text-[#172B45] truncate">{item.publisher}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[11px] font-medium text-[#788596]">Time</span>
                        <span className="text-xs font-mono text-[#172B45]">{new Date(item.published_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                         <Globe className="w-3 h-3 text-[#35B83A]" />
                         <span className="text-[11px] font-semibold text-[#248F29]">Verified feed</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex-grow space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {(item.category || ['Market Update']).slice(0, 3).map((cat) => (
                        <span key={cat} className="rounded-md px-2 py-0.5 bg-[#F7FBF8] border border-[#DDE8DF] text-[11px] font-medium text-[#788596]">
                          {cat.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                    <h2 className="text-lg font-bold text-[#172B45] leading-snug group-hover:text-[#248F29] transition-colors line-clamp-2">{item.title}</h2>
                    <p className="text-sm text-[#788596] line-clamp-2 leading-relaxed">{item.description}</p>
                    <div className="flex items-center justify-end mt-3 pt-3 border-t border-[#E7EFE8]">
                      <Link href={`/news/${item.uuid}`} className="rounded-lg text-xs font-semibold bg-[#F7FBF8] border border-[#DDE8DF] text-[#172B45] px-4 py-2 hover:bg-[#35B83A] hover:border-[#35B83A] hover:text-white transition-all flex items-center gap-1.5">
                        <span>Read report</span>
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
