
'use client';

/**
 * @fileOverview Refined Demo Account Page.
 * Updated with a full-width banner hero spanning left-to-right.
 */

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { 
  Shield, 
  Cpu, 
  Target, 
  Layers, 
  Smartphone, 
  Monitor, 
  CheckCircle2, 
  ArrowRight,
  Globe
} from "lucide-react";
import { Card } from "@/components/ui/card";
import placeholderImages from "@/app/lib/placeholder-images.json";
import { cn } from "@/app/lib/utils";

export default function DemoAccountPage() {
  const benefits = [
    {
      title: "Risk-free practice",
      desc: "Learn to trade without financial risk, refining strategies and learning from mistakes.",
      icon: Shield,
      color: "text-[#35B83A]"
    },
    {
      title: "Skill development",
      desc: "Hone trading abilities, from market analysis to complex decision-making.",
      icon: Target,
      color: "text-[#35B83A]"
    },
    {
      title: "Strategy testing",
      desc: "Experiment with various strategies in real market conditions with zero exposure.",
      icon: Cpu,
      color: "text-[#C9A227]"
    },
    {
      title: "Platform orientation",
      desc: "Get comfortable with the high-performance trading terminal tools and features.",
      icon: Layers,
      color: "text-[#172B45]"
    }
  ];

  const steps = [
    {
      num: "01",
      title: "Register",
      desc: "Sign in to your Varban Markets account to access the demo trading environment."
    },
    {
      num: "02",
      title: "Get demo balance",
      desc: "Access your dashboard and provision a Standard Demo account with a $10,000 virtual balance."
    },
    {
      num: "03",
      title: "Explore the platform",
      desc: "Choose an instrument, configure your workspace, and place your first practice trade."
    }
  ];

  return (
    <div className="bg-[#F0F8F2] min-h-screen text-[#172B45] pb-24">
      {/* 1. FULL WIDTH BANNER HERO */}
      <section className="relative h-[450px] md:h-[550px] bg-[#172B45] overflow-hidden flex items-center">
        <div className="absolute inset-0 z-0">
          <Image 
            src="https://mdb.ad-hoc-news.de/bild/bild-2672536_1200_0.webp" 
            alt="Demo Trading" 
            fill 
            className="object-cover opacity-50" 
            priority
            data-ai-hint="trading room"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/40 to-transparent"></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 w-full text-white text-center lg:text-left">
          <div className="max-w-3xl space-y-6 animate-in fade-in slide-in-from-left-4 duration-700">
            <span className="text-xs font-semibold text-[#35B83A] uppercase tracking-[0.2em] block">Training Infrastructure</span>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight font-display leading-[1.1]">Demo trading <br /> account</h1>
            <p className="text-sm md:text-base text-white/80 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              The Varban Markets risk-free demo account offers you the benefit of sharpening your skills without financial risk.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center lg:justify-start">
              <Link href="/register" className="rounded-lg bg-[#35B83A] hover:bg-[#2CA331] text-white px-8 py-3.5 text-sm font-semibold transition-colors text-center min-w-[180px]">
                Open Demo Account
              </Link>
              <Link href="/login" className="rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm px-8 py-3.5 text-sm font-semibold transition-colors text-center min-w-[180px]">
                Trader Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BENEFITS SECTION */}
      <section className="py-20 max-w-7xl mx-auto px-6 md:px-12">
        <div className="mb-12 space-y-3">
          <h2 className="text-3xl font-bold tracking-tight text-[#172B45] font-display">
            Benefits of using a demo account
          </h2>
          <p className="text-sm text-[#788596] max-w-2xl leading-relaxed">
            Our demo account helps you test strategies and refine your trading approach with zero financial risk before entering live execution.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {benefits.map((b, i) => (
            <Card key={i} className="p-7 bg-white border-[#DDE8DF] space-y-4 hover:border-[#35B83A]/50 transition-all group">
              <div className="w-11 h-11 bg-[#E7F7E8] flex items-center justify-center rounded-lg transition-colors">
                <b.icon className="w-5 h-5 text-[#248F29]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#172B45]">{b.title}</h3>
                <p className="text-xs text-[#788596] leading-relaxed">
                  {b.desc}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* 3. ASSETS & MARKETS */}
      <section className="bg-white border-y border-[#DDE8DF] py-24">
        <div className="max-w-7xl mx-auto px-6 md:px-12 grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
          <div className="relative aspect-video lg:aspect-square bg-[#F0F8F2] overflow-hidden border border-[#DDE8DF]">
             <Image 
              src="https://www.stonex.com/en/-/media/project/gain-capital/stonex/stonex-pro/feature/liquidity-solutions/multi-asset-liquidity.png?h=396&iar=0&w=588" 
              alt="Global Markets" 
              fill 
              className="object-cover opacity-90"
              data-ai-hint="market display"
             />
             <div className="absolute inset-0 flex items-center justify-center">
                <div className="bg-white/90 backdrop-blur-md p-8 border border-[#DDE8DF] shadow-2xl text-center space-y-2">
                   <Globe className="w-8 h-8 text-[#35B83A] mx-auto" />
                   <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#172B45]">150+ Real-time Instruments</p>
                </div>
             </div>
          </div>
          <div className="space-y-8">
            <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#172B45] font-display">
              Explore Varban assets <br /> and markets
            </h2>
            <p className="text-sm md:text-base text-[#788596] leading-relaxed font-medium uppercase tracking-tight">
              Learn to trade with our various assets from leading global financial markets with the same conditions as on live trading accounts.
            </p>
            <div className="space-y-4">
              {['Forex Majors', 'Digital Derivatives', 'Precious Metals', 'Synthetic Indices'].map((item, idx) => (
                <div key={idx} className="flex items-center gap-3 py-3 border-b border-[#F0F8F2]">
                  <CheckCircle2 className="w-4 h-4 text-[#35B83A]" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#172B45]">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. PLATFORMS */}
      <section className="py-24 max-w-7xl mx-auto px-6 md:px-12">
        <div className="text-center mb-16 space-y-2">
          <h2 className="text-3xl font-bold uppercase tracking-tight text-[#172B45] font-display">Hone your skills at home or on the go</h2>
          <p className="text-xs text-[#788596] uppercase tracking-[0.2em] font-bold">Unrestricted Access Across All Nodes</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <Card className="p-10 md:p-16 bg-white border-[#DDE8DF] shadow-sm space-y-6 border-t-4 border-t-[#35B83A]">
            <Monitor className="w-10 h-10 text-[#35B83A]" />
            <div className="space-y-3">
              <h3 className="text-lg font-bold uppercase tracking-tight text-[#172B45]">Desktop & web platforms</h3>
              <p className="text-xs text-[#788596] leading-relaxed uppercase font-bold tracking-tight">
                Explore our native Windows application and WebTerminal to hone your trading skills with advanced technical indicators and multi-monitor support.
              </p>
            </div>
          </Card>
          <Card className="p-10 md:p-16 bg-white border-[#DDE8DF] shadow-sm space-y-6 border-t-4 border-t-[#172B45]">
            <Smartphone className="w-10 h-10 text-[#172B45]" />
            <div className="space-y-3">
              <h3 className="text-lg font-bold uppercase tracking-tight text-[#172B45]">Mobile platforms</h3>
              <p className="text-xs text-[#788596] leading-relaxed uppercase font-bold tracking-tight">
                Whether you prefer our native mobile app or browser-based access, your demo experience is streamlined and efficient with all the institutional features.
              </p>
            </div>
          </Card>
        </div>
      </section>

      {/* 5. HOW TO OPEN */}
      <section className="bg-[#172B45] text-white py-24">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-start">
            <div className="space-y-12">
              <div className="space-y-4">
                <h2 className="text-3xl font-bold uppercase tracking-tight font-display">
                  How to open a <br /> demo account
                </h2>
                <div className="h-1 w-20 bg-[#35B83A]"></div>
              </div>

              <div className="space-y-12">
                {steps.map((s, idx) => (
                  <div key={idx} className="flex gap-6 items-start group">
                    <div className="shrink-0 w-10 h-10 border border-white/20 flex items-center justify-center font-mono font-bold text-sm group-hover:bg-[#35B83A] group-hover:border-[#35B83A] transition-all">
                      {s.num}
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-widest text-white">{s.title}</h4>
                      <p className="text-[11px] text-[#94A3B8] uppercase font-bold tracking-tight leading-relaxed">
                        {s.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-8">
                 <Link href="/register" className="inline-flex items-center gap-2 text-xs font-bold text-[#35B83A] uppercase tracking-[0.2em] hover:text-white transition-colors">
                    Start Step 1 Now <ArrowRight className="w-4 h-4" />
                 </Link>
              </div>
            </div>

            <div className="relative aspect-square bg-white/5 border border-white/10 p-8 shadow-2xl">
               <Image 
                src="https://media.marketmaker.cc/images/blog/tbricks-overview.png" 
                alt="Registration Process" 
                width={800} 
                height={800} 
                className="w-full h-full object-cover grayscale"
                data-ai-hint="abstract secure"
               />
            </div>
          </div>
        </div>
      </section>

      {/* 6. CTA BANNER */}
      <section className="max-w-7xl mx-auto px-6 mt-24">
        <div className="bg-[#35B83A] text-white p-12 md:p-20 flex flex-col md:flex-row justify-between items-center gap-12 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32"></div>
          <div className="space-y-6 text-center md:text-left relative z-10">
            <h2 className="text-3xl md:text-5xl font-bold uppercase tracking-tight leading-tight">
              Test trading <br /> strategies.
            </h2>
            <p className="text-xs md:text-sm text-white/80 leading-relaxed max-w-md uppercase tracking-widest font-bold">
              Experience all of our unique features and better-than-market conditions, risk-free.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 relative z-10 w-full md:w-auto">
            <Link href="/register" className="bg-white text-[#35B83A] px-12 py-5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-[#172B45] hover:text-white transition-all text-center">
              Register Now
            </Link>
            <Link href="/about/contact" className="bg-[#172B45]/20 backdrop-blur-md border border-white/20 text-white px-12 py-5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-white/10 transition-all text-center">
              Speak with Support
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
