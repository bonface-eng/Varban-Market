'use client';

/**
 * @fileOverview Institutional Error Node UI.
 * Refined with natural English and precise viewport centering.
 */

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, RefreshCw, LayoutDashboard, Mail } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useTranslation } from '@/app/lib/i18n-context';
import { marketingCopy as m } from '@/app/lib/marketing-copy';

interface ErrorNodeProps {
  error: Error & { digest?: string };
  reset: () => void;
  context?: string;
}

export default function ErrorNode({ error, reset, context = "System" }: ErrorNodeProps) {
  const { locale } = useTranslation();
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-6 bg-[#F0F8F2]">
      <Card className="max-w-xl w-full bg-white border-[#DDE8DF] rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-300">
        <div className="p-8 md:p-10 text-center space-y-6">
          {/* Status Indicator */}
          <div className="relative flex justify-center">
            <div className="w-16 h-16 bg-[#FDF2F3] border border-[#F3D1D4] rounded-full flex items-center justify-center">
              <ShieldAlert className="w-8 h-8 text-[#DC2626]" />
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#788596] block">
              {m(locale, "errorConnection")}: {context}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#172B45] font-display">
              {m(locale, "errorTitle")}
            </h2>
            <p className="text-sm text-[#788596] leading-relaxed max-w-sm mx-auto">
              {m(locale, "errorBody")}
            </p>
          </div>

          {/* Trace ID */}
          {error.digest && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#F0F8F2] border border-[#DDE8DF] inline-block">
              <span className="text-[10px] font-medium text-[#788596] block mb-0.5">{m(locale, "auditCode")}</span>
              <code className="text-xs font-mono font-semibold text-[#172B45]">{error.digest}</code>
            </div>
          )}

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button 
              onClick={() => reset()}
              className="w-full h-11 rounded-lg bg-[#35B83A] text-white text-xs font-semibold hover:bg-[#2CA331] transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try again
            </button>
            <Link href="/client/dashboard" className="w-full">
              <button className="w-full h-11 rounded-lg bg-white border border-[#DDE8DF] text-[#172B45] text-xs font-semibold hover:bg-[#F0F8F2] transition-colors flex items-center justify-center gap-2">
                <LayoutDashboard className="w-3.5 h-3.5" />
                Back to Dashboard
              </button>
            </Link>
          </div>
        </div>

        <div className="bg-[#F7FBF8] border-t border-[#DDE8DF] py-3.5 px-6 flex justify-between items-center">
          <Link href="/about/contact" className="text-xs font-medium text-[#788596] hover:text-[#248F29] flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5" />
            <span>{m(locale, "contactSupportAction")}</span>
          </Link>
          <span className="text-[11px] font-medium text-[#788596]">
            {m(locale, "safetySystem")}
          </span>
        </div>
      </Card>
    </div>
  );
}
