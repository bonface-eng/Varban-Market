"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import AuthedLayout from "@/components/layout/AdaptiveLayout";

const steps = [
  ["Open the Derived Hub", "From the client navigation, choose Derived Terminal. This workspace is designed for synthetic indices and digit-based contracts."],
  ["Choose a synthetic index", "Use the market selector to choose the index you want to observe. Check the symbol and feed status before making a decision."],
  ["Understand the live chart", "The chart shows the incoming price ticks. Watch how the selected instrument moves, but remember that recent movement does not determine the next tick."],
  ["Read the last-digit panel", "The digit circles show the observed frequency of digits 0–9 in the current sample. Treat them as descriptive statistics only, not a prediction or a signal that a digit is due."],
  ["Choose a contract type", "Select the contract that matches the rule you understand, such as Rise/Fall, Matches/Differs or Over/Under when available. The ticket should explain the condition and any digit or threshold required."],
  ["Set stake and duration", "Choose an amount you can afford to lose and a duration. Tick-based durations count feed ticks; time-based durations use the unit shown in the ticket."],
  ["Review before confirming", "Check the instrument, direction, selected digit or threshold, stake, duration, potential payout and account mode. Submit only when every field is correct."],
  ["Monitor open contracts", "After acceptance, find the contract in the activity area. Check its status, entry details and remaining duration. Early close is available only when the contract offers it."],
  ["Review settled history", "Settled contracts should appear in your account's Derived history with their actual entry, exit, result and profit or loss. If you have no accepted contracts, the page should show an empty state."],
  ["Practice before using real funds", "Use Demo mode to learn the controls and record your own results. Demo performance is not a promise of future performance in Real mode."]
];

export default function DerivedGuidePage() {
  return <AuthedLayout title="Derived Hub guide" subtitle="A practical walkthrough from choosing an index to reviewing settled contracts">
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/help" className="inline-flex items-center gap-2 text-sm font-medium text-[#788596] hover:text-[#172B45]"><ArrowLeft className="h-4 w-4" /> Back to Help Center</Link>
      <Card className="space-y-3 rounded-2xl border-[#DDE8DF] bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-[#172B45]">Before your first Derived trade</h2>
        <p className="text-sm leading-6 text-[#788596]">Start in Demo mode, learn the contract rules and check the live feed. Digit frequency is historical description of the sample on screen; it does not predict the next digit or improve the odds of a particular outcome.</p>
        <div className="flex items-start gap-3 rounded-xl border border-[#DDE8DF] bg-[#F7FBF7] p-4"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#788596]" /><p className="text-sm leading-6 text-[#788596]">Trading can result in the loss of your full stake. Never trade money needed for essentials, and do not treat potential payouts as guaranteed income.</p></div>
      </Card>
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#172B45]">Step-by-step walkthrough</h2>
        {steps.map(([title, description], index) => <Card key={title} className="flex gap-4 rounded-2xl border-[#DDE8DF] bg-white p-5 shadow-sm"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DDE8DF] bg-[#F7FBF7] text-xs font-semibold text-[#263445]">{index + 1}</span><div><h3 className="text-sm font-semibold text-[#172B45]">{title}</h3><p className="mt-1 text-sm leading-6 text-[#788596]">{description}</p></div></Card>)}
      </section>
      <Card className="rounded-2xl border-[#DDE8DF] bg-white p-5 shadow-sm sm:p-7">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#172B45]"><CheckCircle2 className="h-4 w-4" /> Before you submit</h2>
        <ul className="mt-4 space-y-2 text-sm text-[#788596]">{["Correct index and contract type selected","Direction, digit or threshold checked","Stake and duration reviewed","Demo or Real mode confirmed","Feed status is current","You understand the maximum amount at risk"].map(item => <li key={item} className="flex gap-2"><span className="text-[#788596]">•</span>{item}</li>)}</ul>
      </Card>
    </div>
  </AuthedLayout>;
}
