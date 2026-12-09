
"use client";

import AuthedLayout from "@/components/layout/AdaptiveLayout";
import { Card } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function ReferralDocPage() {
  return (
    <AuthedLayout title="Referral Documentation" subtitle="Growth & Partner Reward Framework">
      <div className="max-w-4xl mx-auto space-y-8">
        <Link href="/help" className="inline-flex items-center text-[10px] font-bold uppercase tracking-widest text-[#788596] hover:text-[#172B45] transition-colors">
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Help Center
        </Link>

        <section className="space-y-4">
          <div className="border-b-2 border-[#35B83A] pb-2">
            <h2 className="text-2xl font-bold uppercase tracking-tight text-[#172B45]">Institutional Growth</h2>
          </div>
          <p className="text-xs text-[#788596] leading-relaxed">
            The Varban Markets Referral Program is designed for sophisticated traders and institutional partners looking to expand our professional community. By sharing your unique conduit, you contribute to platform growth and unlock tiered performance rewards.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6 bg-white border-[#DDE8DF] space-y-3 border-t-4 border-t-[#35B83A]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]">Network Monitoring</h3>
            <p className="text-[10px] text-[#788596] leading-relaxed">
              Track your direct enrollments in real-time. View registration dates and activity status of every member in your domain.
            </p>
          </Card>
          <Card className="p-6 bg-white border-[#DDE8DF] space-y-3 border-t-4 border-t-[#35B83A]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]">Reward Settlement</h3>
            <p className="text-[10px] text-[#788596] leading-relaxed">
              Incentives are calculated monthly based on the active trading volume within your network. Payouts credit to your Real balance.
            </p>
          </Card>
          <Card className="p-6 bg-white border-[#DDE8DF] space-y-3 border-t-4 border-t-[#C9A227]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]">Partner Tiers</h3>
            <p className="text-[10px] text-[#788596] leading-relaxed">
              Advance from Standard to Premium and Institutional tiers as your network scales, unlocking higher commission percentages.
            </p>
          </Card>
        </div>

        <section className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#172B45] border-b border-[#DDE8DF] pb-2">The Referral Conduit</h3>
          <div className="space-y-4">
            <div className="p-5 bg-[#F0F8F2] border border-[#DDE8DF] flex gap-4">
              <span className="text-xs font-mono font-bold text-[#35B83A]">01</span>
              <div>
                <h4 className="text-[10px] font-bold uppercase text-[#172B45] mb-1">Generate Your Token</h4>
                <p className="text-[10px] text-[#788596]">Every account features a unique 6-character referral code (e.g. VRB-A1B2C3). Access this in the Referral Portal.</p>
              </div>
            </div>
            <div className="p-5 bg-[#F0F8F2] border border-[#DDE8DF] flex gap-4">
              <span className="text-xs font-mono font-bold text-[#35B83A]">02</span>
              <div>
                <h4 className="text-[10px] font-bold uppercase text-[#172B45] mb-1">Share the Invitation Link</h4>
                <p className="text-[10px] text-[#788596]">Distribute your unique <strong>varbanmarkets.com</strong> invitation link. New traders who use this link are automatically mapped to your domain.</p>
              </div>
            </div>
            <div className="p-5 bg-[#F0F8F2] border border-[#DDE8DF] flex gap-4">
              <span className="text-xs font-mono font-bold text-[#35B83A]">03</span>
              <div>
                <h4 className="text-[10px] font-bold uppercase text-[#172B45] mb-1">Monitor Enrollment</h4>
                <p className="text-[10px] text-[#788596]">As your network members complete identity verification and initiate trading activity, your partner metrics will update instantly.</p>
              </div>
            </div>
          </div>
        </section>

        <Card className="p-8 bg-[#F0F8F2] border border-[#35B83A] space-y-4 shadow-sm border-l-4">
          <h4 className="text-xs font-bold uppercase tracking-widest text-[#35B83A]">Policy Compliance</h4>
          <p className="text-[11px] text-[#788596] leading-relaxed">
            Referral rewards are subject to strict anti-abuse monitoring. Self-referral, circular networks, or fraudulent registration patterns will result in the immediate forfeiture of rewards and account termination. Partners are encouraged to build high-quality networks of sophisticated active traders.
          </p>
        </Card>
      </div>
    </AuthedLayout>
  );
}
