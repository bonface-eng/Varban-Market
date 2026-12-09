'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Bot, CandlestickChart, Home, Newspaper } from 'lucide-react';
import { cn } from '@/app/lib/utils';

const NAV_ITEMS = [
  {
    label: 'Home',
    href: '/client/dashboard',
    icon: Home,
    match: (path: string) => path === '/client/dashboard',
  },
  {
    label: 'Charts',
    href: '/client/terminal',
    icon: CandlestickChart,
    match: (path: string) =>
      path.startsWith('/client/terminal') || path.startsWith('/client/derived-terminal'),
  },
  {
    label: 'MT5 Bot',
    href: '/client/automations',
    icon: Bot,
    match: (path: string) =>
      path.startsWith('/client/automations') || path.startsWith('/client/bots'),
  },
  {
    label: 'News',
    href: '/client/news',
    icon: Newspaper,
    match: (path: string) => path.startsWith('/client/news') || path.startsWith('/news'),
  },
  {
    label: 'Journal',
    href: '/client/history',
    icon: BookOpen,
    match: (path: string) => path.startsWith('/client/history'),
  },
] as const;

interface MobileBottomNavProps {
  /** When embedded inside a terminal footer element, avoids double fixed positioning. */
  embedded?: boolean;
  className?: string;
}

export default function MobileBottomNav({ embedded = false, className }: MobileBottomNavProps) {
  const pathname = usePathname() || '';

  return (
    <nav
      aria-label="Mobile navigation"
      className={cn(
        embedded
          ? 'grid h-full w-full grid-cols-5 items-center'
          : 'fixed inset-x-0 bottom-0 z-[260] grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-5 items-center border-t border-[#DDE8DF] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-colors dark:border-[#1E3044] dark:bg-[#101B28]/95 md:hidden',
        className
      )}
    >
      {NAV_ITEMS.map((item) => {
        const active = item.match(pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'group flex h-full min-w-0 flex-col items-center justify-center gap-0.5 px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#35B83A]',
              active
                ? 'text-[#248F29] dark:text-[#5CE064]'
                : 'text-[#788596] hover:text-[#172B45] dark:text-[#8FA3B8] dark:hover:text-[#EDF4F0]'
            )}
          >
            <span
              className={cn(
                'flex h-7 w-11 items-center justify-center rounded-full transition-colors duration-150',
                active
                  ? 'bg-[#E7F7E8] text-[#248F29] dark:bg-[#132C1B] dark:text-[#5CE064]'
                  : 'group-hover:bg-[#F0F8F2] dark:group-hover:bg-[#152334]'
              )}
            >
              <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
            </span>
            <span
              className={cn(
                'max-w-full truncate text-[10px] leading-tight tracking-tight',
                active ? 'font-semibold' : 'font-medium'
              )}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
