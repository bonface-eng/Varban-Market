'use client';

/**
 * @fileOverview Institutional Market News Feed Component.
 * Linked to the internal report reading workspace.
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Newspaper, Clock, ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
import { fetchMarketNews, NewsItem } from '@/app/lib/news-service';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as copy } from '@/app/lib/client-copy';

export default function MarketNewsFeed() {
  const { locale } = useTranslation();
  const [news, setNews] = useState<NewsItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const loadNews = async () => {
      try {
        const response = await fetchMarketNews();
        if (response.error) {
          setError(true);
        } else {
          setNews(response.data?.slice(0, 5) || []);
        }
      } catch (err) {
        setError(true);
      } finally {
        setIsLoading(false);
      }
    };
    loadNews();
  }, []);

  return (
    <Card className="rounded-xl bg-white border-[#DDE8DF] overflow-hidden shadow-none flex flex-col">
      <div className="px-5 py-4 border-b border-[#DDE8DF] bg-white flex justify-between items-center shrink-0">
        <div className="flex items-center space-x-2">
          <Newspaper className="w-4 h-4 text-[#35B83A]" />
          <h3 className="text-sm font-semibold text-[#172B45]">{copy(locale, 'newsLiveTitle')}</h3>
        </div>
        <Link
          href="/client/news"
          className="text-xs font-semibold text-[#248F29] hover:underline flex items-center gap-1"
        >
          <span>{copy(locale, 'openNews')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="flex-grow overflow-y-auto no-scrollbar">
        {isLoading ? (
          <div className="p-10 flex flex-col items-center justify-center space-y-2.5">
            <Loader2 className="w-5 h-5 text-[#35B83A] animate-spin" />
            <span className="text-xs text-[#788596]">{copy(locale, 'newsLoading')}</span>
          </div>
        ) : error ? (
          <div className="p-10 text-center text-[#788596] space-y-2">
            <AlertTriangle className="w-6 h-6 text-[#DC2626] mx-auto opacity-50" />
            <p className="text-xs">{copy(locale, 'newsSyncInterrupted')}</p>
          </div>
        ) : news.length === 0 ? (
          <div className="p-10 text-center text-[#788596]">
            <p className="text-xs">{copy(locale, 'newsNoRecords')}</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E7EFE8]">
            {news.map((item) => (
              <Link 
                key={item.uuid} 
                href={`/news/${item.uuid}`}
                className="px-5 py-3.5 block hover:bg-[#F7FBF8] transition-colors group"
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[11px] text-[#788596] font-medium">
                    {item.publisher}
                  </span>
                  <div className="flex items-center space-x-1 text-[11px] text-[#788596]">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(item.published_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>

                <h4 className="text-xs font-semibold text-[#172B45] leading-snug group-hover:text-[#248F29] transition-colors line-clamp-2">
                  {item.title}
                </h4>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
