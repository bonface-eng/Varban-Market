
"use client";

import AuthedLayout from "@/components/layout/AdaptiveLayout";
import { Card } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function KycDocPage() {
  return (
    <AuthedLayout title="Identity & KYC Documentation" subtitle="Regulatory Verification Standards">
      <div className="max-w-4xl mx-auto space-y-8">
        <Link href="/help" className="inline-flex items-center text-[10px] font-bold uppercase tracking-widest text-[#777477] hover:text-[#191719] transition-colors">
          <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Help Center
        </Link>

        <section className="space-y-4">
          <div className="border-b-2 border-[#C9A227] pb-2">
            <h2 className="text-2xl font-bold uppercase tracking-tight text-[#191719]">Identity Verification</h2>
          </div>
          <p className="text-xs text-[#777477] leading-relaxed">
            To maintain compliance with international Anti-Money Laundering (AML) regulations, Skydale Global Market requires all traders to undergo identity verification. This process unlocks advanced account features and ensures the security of our trading ecosystem.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-6 bg-white border-[#E7E3E0] space-y-4 border-t-4 border-t-[#777477]">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#191719]">Tier 1: Basic</h3>
              <span className="px-2 py-0.5 bg-[#F8F4EF] border border-[#E7E3E0] text-[8px] font-bold uppercase">Standard</span>
            </div>
            <div className="space-y-2 text-[10px] text-[#777477] font-bold uppercase">
              <p>&bull; Email Address Validation</p>
              <p>&bull; Phone Number Verification</p>
            </div>
            <p className="text-[10px] text-[#777477] pt-2 italic">Limits: Up to $2,000 USD cumulative deposits.</p>
          </Card>

          <Card className="p-6 bg-white border-[#E7E3E0] space-y-4 border-t-4 border-t-[#F36B0B]">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F36B0B]">Tier 2: Verified</h3>
              <span className="px-2 py-0.5 bg-[#F36B0B]/10 border border-[#F36B0B] text-[8px] font-bold uppercase text-[#F36B0B]">Required</span>
            </div>
            <div className="space-y-2 text-[10px] text-[#777477] font-bold uppercase">
              <p>&bull; Government ID (Passport/National ID)</p>
              <p>&bull; Biometric Selfie Verification</p>
            </div>
            <p className="text-[10px] text-[#777477] pt-2 italic">Limits: Unlocks standard withdrawals up to $50k/day.</p>
          </Card>
        </div>

        <section className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#191719] border-b border-[#E7E3E0] pb-2">Acceptable Documents</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 border border-[#E7E3E0] bg-[#F8F4EF] space-y-2">
              <span className="text-[10px] font-bold uppercase block text-[#191719]">Passport</span>
              <p className="text-[9px] text-[#777477]">Must be currently valid. Scan the entire biographical page clearly.</p>
            </div>
            <div className="p-4 border border-[#E7E3E0] bg-[#F8F4EF] space-y-2">
              <span className="text-[10px] font-bold uppercase block text-[#191719]">National ID</span>
              <p className="text-[9px] text-[#777477]">High-resolution photos of both front and back sides are required.</p>
            </div>
            <div className="p-4 border border-[#E7E3E0] bg-[#F8F4EF] space-y-2">
              <span className="text-[10px] font-bold uppercase block text-[#191719]">Driver's License</span>
              <p className="text-[9px] text-[#777477]">Accepted in most jurisdictions if government-issued and includes a photo.</p>
            </div>
          </div>
        </section>

        <Card className="p-6 bg-[#F8F4EF] border border-[#C9A227] space-y-4 shadow-sm border-l-4">
          <h4 className="text-xs font-bold uppercase tracking-widest text-[#191719]">The Audit Window</h4>
          <p className="text-[11px] text-[#777477] leading-relaxed">
            Our compliance team audits submitted documents within <strong>24 to 48 business hours</strong>. During this window, your verification status will show as "Pending". You may still deposit and trade (within Tier 1 limits), but withdrawals will be restricted until the audit is successfully concluded.
          </p>
        </Card>
      </div>
    </AuthedLayout>
  );
}
