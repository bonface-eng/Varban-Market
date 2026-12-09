'use client';

/**
 * @fileOverview Institutional 404 Not Found Node.
 * Provides a professional fallback for unrecognized routes with branded recovery paths.
 */

import Link from "next/link";
import Image from "next/image";
import { 
  ArrowLeft, 
  HelpCircle, 
  ShieldAlert, 
  LayoutDashboard, 
  Mail,
  Search
} from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F0F8F2] flex flex-col items-center justify-center p-6 text-[#172B45]">
      <div className="w-full max-w-2xl space-y-12 text-center animate-in fade-in zoom-in-95 duration-500">
        
        {/* Institutional Branding */}
        <div className="flex justify-center mb-8">
          <Image 
            src="/assets/logo2.png" 
            alt="Varban Markets" 
            width={140} 
            height={30} 
            className="w-auto h-8 object-contain opacity-20 grayscale"
          />
        </div>

        {/* Status Indicator */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] -z-0 select-none pointer-events-none">
            <span className="text-[200px] font-bold font-mono tracking-tighter">404</span>
          </div>
          
          <div className="relative z-10 flex flex-col items-center space-y-5">
            <div className="w-16 h-16 bg-white border border-[#DDE8DF] rounded-2xl flex items-center justify-center">
              <ShieldAlert className="w-8 h-8 text-[#DC2626]" />
            </div>
            
            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-[#788596] uppercase tracking-[0.2em] block">Error 404</span>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#172B45] font-display leading-tight">
                Page not found
              </h1>
              <p className="text-sm text-[#788596] leading-relaxed max-w-md mx-auto">
                The page you requested could not be found or may have moved. Use one of the links below to return to Varban Markets.
              </p>
            </div>
          </div>
        </div>

        {/* Recovery Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto pt-2">
          <Link href="/dashboard" className="flex-grow">
            <button className="w-full rounded-lg py-3 bg-[#35B83A] text-white text-sm font-semibold hover:bg-[#2CA331] transition-colors flex items-center justify-center gap-2">
              <LayoutDashboard className="w-4 h-4" />
              Trader Dashboard
            </button>
          </Link>
          <Link href="/" className="flex-grow">
            <button className="w-full rounded-lg py-3 bg-white border border-[#DDE8DF] text-[#172B45] text-sm font-semibold hover:bg-[#F7FBF8] transition-colors flex items-center justify-center gap-2">
              <ArrowLeft className="w-4 h-4" />
              Return Home
            </button>
          </Link>
        </div>

        {/* Supplementary Support Links */}
        <div className="pt-8 border-t border-[#DDE8DF] max-w-lg mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <Link href="/help" className="group flex items-center gap-2 text-xs font-semibold text-[#788596] hover:text-[#248F29] transition-colors">
              <HelpCircle className="w-4 h-4" />
              <span>Help Center</span>
            </Link>
            <Link href="/about/contact" className="group flex items-center gap-2 text-xs font-semibold text-[#788596] hover:text-[#248F29] transition-colors">
              <Mail className="w-4 h-4" />
              <span>Technical Desk</span>
            </Link>
            <Link href="/markets" className="group flex items-center gap-2 text-xs font-semibold text-[#788596] hover:text-[#248F29] transition-colors">
              <Search className="w-4 h-4" />
              <span>Market Registry</span>
            </Link>
          </div>
        </div>

        {/* Institutional Watermark */}
        <div className="pt-12">
          <p className="text-[8px] font-bold text-[#DDE8DF] uppercase tracking-[0.3em]">
            Varban Institutional Node &bull; Seychelles &bull; London, United Kingdom
          </p>
        </div>

      </div>
    </div>
  );
}
