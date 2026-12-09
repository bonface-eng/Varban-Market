'use client';

import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { ThemePreference, useTheme } from '@/app/lib/theme-context';
import { cn } from '@/app/lib/utils';

interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
  className?: string;
}

const OPTIONS: Array<{ value: ThemePreference; label: string; Icon: typeof Sun }> = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'Auto', Icon: Monitor },
];

export default function ThemeToggle({ variant = 'segmented', className }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        className={cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DDE8DF] bg-[#F7FBF8] text-[#172B45] transition-colors hover:bg-[#E7F7E8] hover:text-[#248F29] dark:border-[#1E3044] dark:bg-[#152334] dark:text-[#EDF4F0] dark:hover:bg-[#183823]',
          className
        )}
      >
        {isDark ? <Sun className="h-4 w-4 text-[#5CE064]" /> : <Moon className="h-4 w-4 text-[#263445]" />}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className={cn(
        'grid grid-cols-3 gap-1 rounded-lg border border-[#DDE8DF] bg-white p-1 dark:border-[#1E3044] dark:bg-[#0E1824]',
        className
      )}
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-pressed={active}
            className={cn(
              'flex min-h-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-semibold transition-colors',
              active
                ? 'bg-[#35B83A] text-white shadow-xs'
                : 'text-[#788596] hover:bg-[#F0F8F2] hover:text-[#172B45] dark:text-[#8FA3B8] dark:hover:bg-[#192A3D] dark:hover:text-[#EDF4F0]'
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
