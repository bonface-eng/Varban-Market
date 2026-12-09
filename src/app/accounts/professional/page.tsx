import Link from "next/link";
import Image from "next/image";
import { Check, ShieldCheck, Zap, BarChart3, Sliders, Table as TableIcon, Clock, Info } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import placeholderImages from "@/app/lib/placeholder-images.json";

/**
 * @fileOverview Professional Account Specification Page.
 * Updated with a full-width banner hero spanning left-to-right.
 */

export default function ProfessionalAccountsPage() {
  const accountTiers = [
    {
      title: "Pro",
      subtitle: "Our instant execution account, with zero commission & low spread.",
      features: [
        { label: "Minimum deposit", value: "$200" },
        { label: "Spread", value: "From 0.1 pips" },
        { label: "Commission", value: "No commission" },
        { label: "Maximum leverage", value: "1:400" },
        { label: "Order execution", value: "Instant" }
      ],
      color: "border-t-[#35B83A]"
    },
    {
      title: "Zero",
      subtitle: "Zero spread on the top 30 instruments. Market execution, no requotes.",
      features: [
        { label: "Minimum deposit", value: "$200" },
        { label: "Spread", value: "From 0 pips" },
        { label: "Commission", value: "From $0.05/lot" },
        { label: "Maximum leverage", value: "1:400" },
        { label: "Order execution", value: "Market" }
      ],
      color: "border-t-[#35B83A]"
    },
    {
      title: "Raw Spread",
      subtitle: "Lowest spreads with fixed commission per lot. Market execution.",
      features: [
        { label: "Minimum deposit", value: "$200" },
        { label: "Spread", value: "From 0 pips" },
        { label: "Commission", value: "Up to $3.50/lot" },
        { label: "Maximum leverage", value: "1:400" },
        { label: "Order execution", value: "Market" }
      ],
      color: "border-t-[#172B45]"
    }
  ];

  const comparisonRows = [
    { label: "Minimum deposit", pro: "$200", zero: "$200", raw: "$200" },
    { label: "SpreadÂ¹", pro: "From 0.1 pips", zero: "From 0 pips", raw: "From 0 pips" },
    { label: "Commission", pro: "No commission", zero: "From $0.05/side per lot", raw: "Up to $3.50/side per lot" },
    { label: "Maximum leverage", pro: "1:400", zero: "1:400", raw: "1:400" },
    { label: "Instruments", pro: "Forex, metals, energies, stocks, indices", zero: "Forex, metals, energies, stocks, indices", raw: "Forex, metals, energies, stocks, indices" },
    { label: "Minimum lot size", pro: "0.01", zero: "0.01", raw: "0.01" },
    { label: "Maximum lot size", pro: "200 (Day), 60 (Night)", zero: "200 (Day), 60 (Night)", raw: "200 (Day), 60 (Night)" },
    { label: "Max positions", pro: "Unlimited", zero: "Unlimited", raw: "Unlimited" },
    { label: "Hedged margin", pro: "0%", zero: "0%", raw: "0%" },
    { label: "Margin call", pro: "30%", zero: "30%", raw: "30%" },
    { label: "Stop out", pro: "20%", zero: "20%", raw: "20%" },
    { label: "Order execution", pro: "Instant", zero: "Market", raw: "Market" },
    { label: "Swap-free", pro: "Available", zero: "Available", raw: "Available" },
  ];

  return (
    <div className="bg-[#F0F8F2] min-h-screen text-[#172B45] pb-24">
      {/* 1. FULL WIDTH BANNER HERO */}
      <section className="relative h-[450px] md:h-[550px] bg-[#172B45] overflow-hidden flex items-center">
        <div className="absolute inset-0 z-0">
          <Image 
            src={placeholderImages.pro_hero.url} 
            alt="Professional Accounts" 
            fill 
            className="object-cover opacity-50" 
            priority
            sizes="100vw"
            data-ai-hint={placeholderImages.pro_hero.hint}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#172B45] via-[#172B45]/70 to-transparent"></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 w-full text-white">
          <div className="max-w-3xl space-y-6 animate-in fade-in slide-in-from-left-4 duration-700">
            <span className="text-xs font-semibold text-[#35B83A] uppercase tracking-[0.2em] block">Institutional Series</span>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight font-display leading-[1.1]">Professional <br /> accounts</h1>
            <p className="text-sm md:text-base text-white/80 max-w-xl leading-relaxed">
              Accounts that meet the needs of the most experienced traders. Low spread or spread-free accounts with execution to suit day-traders and algotraders.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link href="/register" className="rounded-lg bg-[#35B83A] hover:bg-[#2CA331] text-white px-8 py-3.5 text-sm font-semibold transition-colors text-center">
                Open Pro Account
              </Link>
              <Link href="/login" className="rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm px-8 py-3.5 text-sm font-semibold transition-colors text-center">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-20">
        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-16">
          {accountTiers.map((tier, i) => (
            <Card key={i} className={`p-8 border-[#DDE8DF] bg-white flex flex-col justify-between border-t-4 ${tier.color.replace("#35B83A", "#35B83A")}`}>
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[#172B45]">{tier.title}</h2>
                  <p className="text-sm text-[#788596] mt-1.5 leading-relaxed">{tier.subtitle}</p>
                </div>
                <div className="space-y-3 pt-2">
                  {tier.features.map((feat, idx) => (
                    <div key={idx} className="flex justify-between items-baseline border-b border-[#E7EFE8] pb-2.5">
                      <span className="text-xs font-medium text-[#788596]">{feat.label}</span>
                      <span className="text-xs font-mono font-semibold text-[#172B45]">{feat.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-8">
                 <Link href="/register" className="w-full py-2.5 rounded-lg bg-[#35B83A] text-white text-xs font-semibold flex items-center justify-center hover:bg-[#2CA331] transition-colors">Select {tier.title}</Link>
              </div>
            </Card>
          ))}
        </div>

        {/* Technical Specification Table */}
        <div className="mb-20">
          <div className="flex items-center gap-3 mb-6">
            <TableIcon className="w-5 h-5 text-[#35B83A]" />
            <h2 className="text-xl font-bold tracking-tight text-[#172B45]">Technical matrix</h2>
          </div>
          
          <Card className="bg-white border-[#DDE8DF] overflow-hidden rounded-xl">
            <Table>
              <TableHeader className="bg-[#F0F8F2]">
                <TableRow>
                  <TableHead className="w-1/4 text-[10px] font-bold uppercase tracking-widest">Parameters</TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest">Pro</TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest">Zero</TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest">Raw Spread</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {comparisonRows.map((row, i) => (
                  <TableRow key={i} className="hover:bg-[#F0F8F2] transition-colors">
                    <TableCell className="font-bold text-[#788596] uppercase tracking-tighter text-[10px]">{row.label}</TableCell>
                    <TableCell className="text-center font-bold text-[#172B45] text-xs">{row.pro}</TableCell>
                    <TableCell className="text-center font-bold text-[#172B45] text-xs">{row.zero}</TableCell>
                    <TableCell className="text-center font-bold text-[#172B45] text-xs">{row.raw}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <div className="flex items-start gap-2 mt-6">
            <Info className="w-3.5 h-3.5 text-[#35B83A] shrink-0 mt-0.5" />
            <p className="text-[10px] text-[#788596] leading-relaxed uppercase font-medium">
              Â¹ Spreads are dynamic and fluctuate based on market liquidity and volatility. Top 30 instruments on Zero account have 0 spread for 95% of the trading day. Fixed commissions are applied per lot per side.
            </p>
          </div>
        </div>

        {/* Professional Execution Notice */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <div className="border-l-4 border-[#35B83A] pl-8 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-[#172B45]">Instant vs Market Execution</h3>
              <p className="text-xs text-[#788596] leading-relaxed font-medium uppercase tracking-tight">
                Our Pro account offers <span className="text-[#172B45] font-bold">Instant Execution</span>, ensuring your order is filled at the price you see or not at all. Zero and Raw Spread accounts utilize <span className="text-[#172B45] font-bold">Market Execution</span>, where orders are filled at the best available market price with no requotes.
              </p>
            </div>
            
            <div className="p-8 bg-[#172B45] text-white space-y-6 shadow-2xl relative overflow-hidden">
               <div className="relative z-10 space-y-4">
                  <div className="flex items-center gap-2 text-[#C9A227]">
                    <Clock className="w-5 h-5" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Time-Based Limitations</span>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-tight leading-relaxed">
                    Maximum lot sizes adapt to market hours. During peak liquidity (7:00 - 21:00 GMT), the engine supports up to 200 lots. Nighttime limits are restricted to 60 lots to maintain price integrity during low-volume sessions.
                  </p>
               </div>
               <div className="absolute bottom-0 right-0 w-32 h-32 bg-white/5 rounded-tl-full"></div>
            </div>
          </div>

          <Card className="p-10 bg-white border-[#DDE8DF] space-y-6">
            <ShieldCheck className="w-12 h-12 text-[#35B83A]" />
            <h4 className="text-xl font-bold uppercase tracking-tight">Institutional Standards</h4>
            <p className="text-xs text-[#788596] leading-relaxed uppercase font-bold tracking-tight">
              All professional accounts feature Negative Balance Protection, ensuring you can never lose more than your initial deposit. Algotraders enjoy unrestricted API access and zero execution requotes on all market-execution tiers.
            </p>
            <div className="pt-4">
               <Link href="/about/contact" className="text-[10px] font-bold uppercase tracking-widest text-[#35B83A] flex items-center gap-2">
                 Speak with an Institutional Account Manager <Zap className="w-3.5 h-3.5" />
               </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
