"use client";

/**
 * @fileOverview Public Market Registry page (landing chrome: Navbar + Footer).
 * The authenticated equivalent lives at /client/markets.
 */

import Link from "next/link";
import Image from "next/image";
import MarketRegistry from "@/components/markets/MarketRegistry";

export default function MarketsClient() {
  return (
    <div className="bg-[#F0F8F2] min-h-screen text-[#172B45] pb-24">
      {/* 1. FULL WIDTH BANNER HERO */}
      <section className="relative h-[400px] md:h-[500px] bg-[#172B45] overflow-hidden flex items-center">
        <div className="absolute inset-0 z-0">
          <Image 
            src="https://picsum.photos/seed/markets_hub/1920/800" 
            alt="Global Markets Hub" 
            fill 
            className="object-cover opacity-50 grayscale" 
            priority
            data-ai-hint="stock market board"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/40 to-transparent"></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 w-full text-white">
          <div className="max-w-3xl space-y-8 animate-in fade-in slide-in-from-left-4 duration-700">
            <span className="text-[10px] font-bold text-[#35B83A] uppercase tracking-[0.4em] block">Market Domain</span>
            <h1 className="text-4xl md:text-7xl font-normal tracking-tight font-display leading-[1.1]">The global market <br /> registry.</h1>
            <p className="text-sm md:text-lg text-white/80 max-w-xl leading-relaxed font-medium uppercase tracking-tight">
              Access over 150 financial instruments across Forex, Equities, Commodities and Digital Assets with deterministic execution.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Link href="/register" className="bg-[#35B83A] hover:bg-[#2CA331] text-white px-12 py-5 text-[10px] font-bold uppercase tracking-[0.2em] transition-all shadow-xl text-center">
                Open Account
              </Link>
              <Link href="/login" className="bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm px-12 py-5 text-[10px] font-bold uppercase tracking-[0.2em] transition-all text-center">
                Sign in
              </Link>
              <Link href="/markets/research" className="bg-white text-[#172B45] hover:bg-[#EDEDEB] px-8 py-5 text-[10px] font-bold uppercase tracking-[0.2em] transition-all text-center">
                Market Research
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <MarketRegistry variant="public" />
        <section className="mt-12 border border-[#DDE8DF] bg-white p-6 md:flex md:items-center md:justify-between md:gap-8 md:p-8">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#35B83A]">Index methodology & market integrity</p>
            <h2 className="mt-3 text-xl font-semibold tracking-tight text-[#172B45]">How Varban synthetic volatility indices are designed</h2>
            <p className="mt-2 text-sm leading-6 text-[#788596]">Read the VSMI methodology covering the stochastic price model, volatility profiles, random-number integrity, tick publication, validation and governance. The public document also explains how Varban-generated indices differ from third-party feeds.</p>
          </div>
          <Link href="/markets/volatility-methodology" className="mt-5 inline-flex shrink-0 items-center justify-center border border-[#DDE8DF] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#172B45] hover:border-[#35B83A] hover:text-[#35B83A] md:mt-0">Read methodology</Link>
        </section>
      </div>
    </div>
  );
}
