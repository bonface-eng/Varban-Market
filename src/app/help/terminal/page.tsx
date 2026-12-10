"use client";

import Link from "next/link";
import { ArrowLeft, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import AuthedLayout from "@/components/layout/AdaptiveLayout";

const steps = [
  ["Open the Trading Terminal", "Choose Terminal from the client navigation. The workspace brings together the market selector, price chart and order controls."],
  ["Select an instrument", "Use the market selector to choose the instrument you want to trade. Confirm the symbol in the chart and order ticket."],
  ["Read the chart and market status", "Observe the current price, recent movement and any indicators you use. Check that the feed is current. A chart helps you assess conditions but cannot predict the next move."],
  ["Choose the direction", "Select Buy/Rise or Sell/Fall only after reading the contract's exact settlement condition. Do not assume every product uses the same rule."],
  ["Enter your stake", "Choose a stake that fits your risk limit. Review the amount at risk and any displayed potential payout. A potential payout is conditional, not guaranteed."],
  ["Set duration and order options", "Choose the duration and any other options shown by the ticket. Understand whether the duration is measured in ticks, seconds or another unit."],
  ["Review and confirm", "Check the instrument, direction, stake, duration, account mode and all displayed contract terms. Confirm only if the details are correct."],
  ["Monitor your open position", "Use the open trades or activity area to follow the accepted position and its status. If an Early Close option appears, review the quoted amount before deciding."],
  ["Review your results", "Open Trade History to see settled positions. Use the export option if available. Compare the recorded instrument, direction, stake and result with your own notes."],
  ["Learn in Demo first", "Practice the complete process in Demo mode before considering Real mode. Demo outcomes do not guarantee future outcomes."]
];

export default function TerminalDocPage() {
  return <AuthedLayout title="Trading Terminal guide" subtitle="Learn the chart, order ticket and trade lifecycle step by step">
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/help" className="inline-flex items-center gap-2 text-sm font-medium text-[#777477] hover:text-[#191719]"><ArrowLeft className="h-4 w-4" /> Back to Help Center</Link>
      <Card className="space-y-3 rounded-2xl border-[#E7E3E0] bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-[#191719]">How to place your first trade</h2>
        <p className="text-sm leading-6 text-[#777477]">Take time to learn the order ticket before submitting an order. The exact controls and settlement rules can differ by instrument and contract type, so use the terms displayed in the live ticket.</p>
        <div className="flex items-start gap-3 rounded-xl border border-[#E7E3E0] bg-[#F7FBF7] p-4"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#777477]" /><p className="text-sm leading-6 text-[#777477]">Trading involves risk and you can lose your stake. Potential returns are not guaranteed. Start in Demo mode and never risk money you cannot afford to lose.</p></div>
      </Card>
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#191719]">Step-by-step walkthrough</h2>
        {steps.map(([title, description], index) => <Card key={title} className="flex gap-4 rounded-2xl border-[#E7E3E0] bg-white p-5 shadow-sm"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E7E3E0] bg-[#F7FBF7] text-xs font-semibold text-[#191719]">{index + 1}</span><div><h3 className="text-sm font-semibold text-[#191719]">{title}</h3><p className="mt-1 text-sm leading-6 text-[#777477]">{description}</p></div></Card>)}
      </section>
      <Card className="rounded-2xl border-[#E7E3E0] bg-white p-5 shadow-sm sm:p-7">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#191719]"><CheckCircle2 className="h-4 w-4" /> Final order checklist</h2>
        <ul className="mt-4 space-y-2 text-sm text-[#777477]">{["Instrument matches the chart","Feed status is current","Direction and settlement condition understood","Stake and duration checked","Account mode confirmed","Potential loss understood"].map(item => <li key={item} className="flex gap-2"><span className="text-[#777477]">•</span>{item}</li>)}</ul>
      </Card>
    </div>
  </AuthedLayout>;
}
