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
    <Card className="bg-white border-[#E4E4E4] overflow-hidden shadow-sm flex flex-col h-full">
      <div className="p-4 border-b border-[#E4E4E4] bg-[#F7F7F5] flex justify-between items-center shrink-0">
        <div className="flex items-center space-x-2">
          <Newspaper className="w-4 h-4 text-[#0055FF]" />
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#0A0A0A]">{copy(locale, 'newsLiveTitle')}</h3>
        </div>
      </div>

      <div className="flex-grow overflow-y-auto no-scrollbar">
        {isLoading ? (
          <div className="p-12 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-6 h-6 text-[#0055FF] animate-spin" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#6B7280]">{copy(locale, 'newsLoading')}</span>
          </div>
        ) : error ? (
          <div className="p-12 text-center text-[#6B7280] space-y-3">
            <AlertTriangle className="w-8 h-8 text-[#C43D3D] mx-auto opacity-30" />
            <p className="text-[10px] font-bold uppercase tracking-wider">{copy(locale, 'newsSyncInterrupted')}</p>
          </div>
        ) : news.length === 0 ? (
          <div className="p-12 text-center text-[#6B7280]">
            <p className="text-[10px] font-bold uppercase tracking-wider">{copy(locale, 'newsNoRecords')}</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E4E4E4]">
            {news.map((item) => (
              <Link 
                key={item.uuid} 
                href={`/news/${item.uuid}`}
                className="p-5 block hover:bg-[#F7F7F5] transition-colors group"
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="text-[9px] text-[#6B7280] font-mono uppercase tracking-tighter font-bold">
                    {item.publisher}
                  </span>
                  <div className="flex items-center space-x-1.5 text-[8px] text-[#6B7280] font-bold uppercase">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(item.published_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>

                <h4 className="text-[11px] font-bold text-[#0A0A0A] leading-tight mb-2 group-hover:text-[#0055FF] transition-colors">
                  {item.title}
                </h4>
                
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#F7F7F5]">
                   <span className="text-[8px] font-mono text-[#E4E4E4] uppercase">ID: {item.uuid.substring(0,6).toUpperCase()}</span>
                   <span className="text-[9px] font-bold uppercase text-[#0055FF] opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                      {copy(locale, "newsReadMore")} <ArrowRight className="w-3 h-3" />
                   </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 border-t border-[#E4E4E4] bg-[#F7F7F5] text-center">
        <Link 
          href="/news"
          className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280] hover:text-[#0A0A0A] transition-colors flex items-center justify-center gap-1.5 mx-auto"
        >
          <span>{copy(locale, 'openNews')}</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </Card>
  );
}
