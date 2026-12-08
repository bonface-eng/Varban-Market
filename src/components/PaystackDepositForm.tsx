"use client";

import { Card } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";

export default function DisabledPaymentForm() {
  return (
    <Card className="bg-white border-[#E4E4E4] p-8 shadow-sm">
      <div className="flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#C9A227] shrink-0" />
        <div>
          <h3 className="text-sm font-bold text-[#0A0A0A]">Card payments temporarily unavailable</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">Card deposits are paused until authenticated provider verification, signed callbacks, idempotent reconciliation, and server-side ledger settlement are implemented. No payment will be initiated.</p>
        </div>
      </div>
    </Card>
  );
}
