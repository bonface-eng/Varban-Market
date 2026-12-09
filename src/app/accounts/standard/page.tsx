import Link from "next/link";
import Image from "next/image";
import { Check, ShieldCheck, Zap, Globe, Table as TableIcon, Info, Clock, AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AccountTypesBlock, FeesSummary, RiskWarningBlock, InfoCtas } from "@/components/marketing/InfoBlocks";
import { CompanyInfoBlock } from "@/components/marketing/CompanyInfoBlock";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/**
 * @fileOverview Standard Account Specification Page.
 * Updated with a full-width banner hero spanning left-to-right.
 */

export default function StandardAccountsPage() {
  const accountHighlights = [
    {
      title: "Standard",
      subtitle: "Our most popular account. Great for all types of traders.",
      features: [
        { label: "Minimum deposit", value: "$10" },
        { label: "Spread", value: "From 0.2 pips" },
        { label: "Commission", value: "No commission" },
        { label: "Maximum leverage", value: "1:400" },
        { label: "Instruments", value: "Forex, metals, energies, stocks, indices" }
      ],
      primary: true
    },
    {
      title: "Standard Cent",
      subtitle: "Designed for new traders. Trade with micro lots to get started.",
      features: [
        { label: "Minimum deposit", value: "$10" },
        { label: "Spread", value: "From 0.3 pips" },
        { label: "Commission", value: "No commission" },
        { label: "Maximum leverage", value: "1:400" },
        { label: "Instruments", value: "Forex, metals" }
      ],
      primary: false
    }
  ];

  const comparisonRows = [
    { label: "Minimum deposit", standard: "$10", cent: "$10" },
    { label: "SpreadÂ¹", standard: "From 0.2 pips", cent: "From 0.3 pips" },
    { label: "Commission", standard: "No commission", cent: "No commission" },
    { label: "Maximum leverage", standard: "1:400", cent: "1:400" },
    { label: "Instruments", standard: "Forex, metals, energies, stocks, indices", cent: "Forex, metals" },
    { label: "Minimum lot size", standard: "0.01", cent: "0.01" },
    { label: "Maximum lot size", standard: "200 (Day), 60 (Night)", cent: "200" },
    { label: "Maximum positions", standard: "Unlimited", cent: "1000" },
    { label: "Hedged margin", standard: "0%", cent: "0%" },
    { label: "Margin call", standard: "60%", cent: "60%" },
    { label: "Stop out", standard: "20%", cent: "20%" },
    { label: "Order execution", standard: "Market", cent: "Market" },
    { label: "Swap-free", standard: "Available", cent: "Available" },
  ];

  return (
    <div className="bg-[#F0F8F2] min-h-screen text-[#172B45] pb-24">
      {/* 1. FULL WIDTH BANNER HERO */}
      <section className="relative h-[450px] md:h-[550px] bg-[#172B45] overflow-hidden flex items-center">
        <div className="absolute inset-0 z-0">
          <Image 
            src="https://www.stonex.com/en/-/media/project/gain-capital/stonex/stonex-pro/feature/liquidity-solutions/multi-asset-liquidity.png?h=396&iar=0&w=588" 
            alt="City skyline representing Varban Markets Standard trading accounts" 
            fill 
            className="object-cover opacity-50 grayscale" 
            priority
            sizes="100vw"
            data-ai-hint="modern skyscraper"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/40 to-transparent"></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 w-full text-white">
          <div className="max-w-3xl space-y-6 animate-in fade-in slide-in-from-left-4 duration-700">
            <span className="text-xs font-semibold text-[#35B83A] uppercase tracking-[0.2em] block">Trading Accounts</span>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight font-display leading-[1.1]">Standard <br /> accounts</h1>
            <p className="text-sm md:text-base text-white/80 max-w-xl leading-relaxed">
              Feature-rich, commission-free trading accounts that suit the needs of today&apos;s traders. Experience the advantages of our most popular account.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link href="/register" className="rounded-lg bg-[#35B83A] hover:bg-[#2CA331] text-white px-8 py-3.5 text-sm font-semibold transition-colors text-center">
                Open Account
              </Link>
              <Link href="/login" className="rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm px-8 py-3.5 text-sm font-semibold transition-colors text-center">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-20">
        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
          {accountHighlights.map((acc, i) => (
            <Card key={i} className={`p-8 border-[#DDE8DF] bg-white flex flex-col justify-between ${acc.primary ? 'border-t-4 border-t-[#35B83A]' : 'border-t-4 border-t-[#172B45]'}`}>
              <div className="space-y-5">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-[#172B45]">{acc.title}</h2>
                  <p className="text-sm text-[#788596] mt-1">{acc.subtitle}</p>
                </div>
                <div className="space-y-3">
                  {acc.features.map((feat, idx) => (
                    <div key={idx} className="flex justify-between items-baseline border-b border-[#E7EFE8] pb-2.5">
                      <span className="text-xs font-medium text-[#788596]">{feat.label}</span>
                      <span className="text-xs font-semibold text-[#172B45] text-right max-w-[180px]">{feat.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Technical Specification Table */}
        <div className="mb-20">
          <div className="flex items-center gap-3 mb-6">
            <TableIcon className="w-5 h-5 text-[#35B83A]" />
            <h2 className="text-xl font-bold tracking-tight text-[#172B45]">Detailed comparison</h2>
          </div>
          
          <Card className="bg-white border-[#DDE8DF] overflow-hidden rounded-xl">
            <Table>
              <TableHeader className="bg-[#F7FBF8]">
                <TableRow>
                  <TableHead className="w-1/3 text-xs font-semibold text-[#788596]">Parameters</TableHead>
                  <TableHead className="text-center text-xs font-semibold text-[#788596]">Standard</TableHead>
                  <TableHead className="text-center text-xs font-semibold text-[#788596]">Standard Cent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {comparisonRows.map((row, i) => (
                  <TableRow key={i} className="hover:bg-[#F7FBF8] transition-colors">
                    <TableCell className="font-medium text-[#788596] text-xs">{row.label}</TableCell>
                    <TableCell className="text-center font-semibold text-[#172B45] text-xs">{row.standard}</TableCell>
                    <TableCell className="text-center font-semibold text-[#172B45] text-xs">{row.cent}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <p className="text-[10px] text-[#788596] mt-4 italic font-medium">Â¹ Spreads are dynamic and depend on market conditions. Refer to the terminal for live pricing.</p>
        </div>

        {/* Technical Data Blocks: Lot Size Limitations */}
        <div className="space-y-12">
          <div className="border-b-2 border-[#172B45] pb-4">
            <h2 className="text-2xl font-bold uppercase tracking-tight flex items-center gap-3">
              <Clock className="w-6 h-6 text-[#35B83A]" />
              Trade Limitations & Lot Sizes
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="space-y-6">
              <div className="p-6 bg-white border border-[#DDE8DF] border-l-4 border-l-[#35B83A]">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#172B45] mb-4">Nighttime Trades (21:00 - 06:59 GMT+0)</h3>
                <p className="text-xs text-[#788596] leading-relaxed mb-6">
                  Maximum lot sizes available per position for all account types during nighttime hours:
                </p>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-[9px] font-bold text-[#172B45] uppercase tracking-widest block border-b border-[#F0F8F2] pb-1">Indices</span>
                    <ul className="text-[10px] text-[#788596] space-y-1 font-mono">
                      <li>AUS200, DE30, FR40, US30 â€” 100 lots</li>
                      <li>JP225 â€” 1000 lots</li>
                      <li>HK50 â€” 160 lots</li>
                      <li>STOXX50 â€” 20 lots</li>
                      <li>USTEC â€” 200 lots</li>
                      <li>US500 â€” 300 lots</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <span className="text-[9px] font-bold text-[#172B45] uppercase tracking-widest block border-b border-[#F0F8F2] pb-1">Commodities & Metals</span>
                    <ul className="text-[10px] text-[#788596] space-y-1 font-mono">
                      <li>UKOIL, XNGUSD, XAGUSD, XCUUSD â€” 20 lots</li>
                      <li>XAUUSD â€” 200 lots</li>
                      <li>XNIUSD â€” 10 lots</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <div className="p-6 bg-white border border-[#DDE8DF] border-l-4 border-l-[#35B83A]">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#172B45] mb-4">Daytime Trades (7:00 - 20:59 GMT+0)</h3>
                <div className="space-y-4 text-[10px] font-mono text-[#788596]">
                  <div className="flex justify-between items-center py-2 border-b border-[#F0F8F2]">
                    <span className="font-bold text-[#172B45]">Standard Max Lot</span>
                    <span>200 Lots</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-[#F0F8F2]">
                    <span className="font-bold text-[#172B45]">USDJPY (MT5)</span>
                    <span>300 Lots</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-[#F0F8F2]">
                    <span className="font-bold text-[#172B45]">USOIL</span>
                    <span>50 Lots</span>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-[#172B45] text-white shadow-xl relative overflow-hidden">
                <div className="relative z-10 space-y-4">
                  <div className="flex items-center gap-2 text-[#C9A227]">
                    <AlertTriangle className="w-4 h-4" />
                    <span className="text-[9px] font-bold uppercase tracking-widest">Execution Notice</span>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-tight leading-relaxed">
                    All other instruments, excluding those mentioned, have a maximum nighttime lot size of 60 lots. Market conditions may trigger dynamic adjustments to these thresholds.
                  </p>
                </div>
                <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-bl-full -z-0"></div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-20 space-y-8">
          <AccountTypesBlock />
          <FeesSummary />
          <RiskWarningBlock />
          <CompanyInfoBlock />
        </div>

        {/* CTA Footer */}
        <div className="mt-20 p-12 bg-white border border-[#DDE8DF] text-center space-y-6 shadow-sm">
          <ShieldCheck className="w-12 h-12 text-[#35B83A] mx-auto" />
          <h3 className="text-xl font-bold uppercase tracking-tight">Ready to trade the Standard?</h3>
          <p className="text-xs text-[#788596] max-w-md mx-auto uppercase font-bold tracking-widest">Open an account, or practise first on a demo account.</p>
          <div className="pt-4">
          </div>
          <InfoCtas className="justify-center" />
        </div>
      </div>
    </div>
  );
}
