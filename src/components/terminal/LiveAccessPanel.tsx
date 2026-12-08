'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, ShieldCheck } from 'lucide-react';
import type { LiveStatus } from '@/app/lib/live-trading';

interface Props {
  market: 'standard' | 'derived';
  status: LiveStatus | null;
  loading: boolean;
  error?: string | null;
  onOptIn: (opts: { enabled: boolean; riskAcknowledged: boolean }) => Promise<{ ok: true } | { ok: false; error: string }>;
}

/** Compact access controls. The server continues to enforce KYC and versioned risk consent. */
export default function LiveAccessPanel({ market, status, loading, error, onOptIn }: Props) {
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (loading && !status) return <p role="status" className="py-1 text-[10px] text-[#667085]">Checking live access…</p>;

  if (status?.available !== false) return null;

  const disclosureAccepted = status?.disclosureAccepted === true;
  const needsOptIn = status?.optedIn !== true;
  const needsAction = needsOptIn || !disclosureAccepted;
  const reason = status?.availabilityReason || error || 'Live execution is not currently available.';

  const submit = async () => {
    if ((!ack && !disclosureAccepted) || busy || !needsAction) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await onOptIn({ enabled: true, riskAcknowledged: true });
      if (result.ok === false) setMessage(result.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 border-t border-[#EAECF0] py-2">
      <p className="text-[10px] font-semibold text-[#344054]">Live {market === 'derived' ? 'Derived contracts' : 'market'} access</p>
      <p role="status" className="text-[10px] leading-4 text-[#667085]">{reason}</p>
      {!disclosureAccepted && (
        <label className="flex cursor-pointer items-start gap-2 text-[10px] leading-4 text-[#667085]">
          <input type="checkbox" checked={ack} onChange={event => setAck(event.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#101828]" />
          <span>I have read and accept the current risk disclosure{status?.requiredDisclosureVersion ? ` (v${status.requiredDisclosureVersion})` : ''}. I understand I may lose some or all of the amount traded.</span>
        </label>
      )}
      {(message || error) && <p role="alert" className="text-[10px] text-[#B42318]"><AlertTriangle className="mr-1 inline h-3 w-3" />{message || error}</p>}
      {needsAction && (
        <button type="button" disabled={(!ack && !disclosureAccepted) || busy} onClick={() => void submit()} className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#101828] underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-40">
          <Check className="h-3 w-3" />{busy ? 'Saving…' : disclosureAccepted ? 'Enable live trading' : 'Save acknowledgement and enable live trading'}
        </button>
      )}
      {disclosureAccepted && <p className="text-[10px] font-medium text-[#16835B]">Risk disclosure accepted for this version. It will not be requested again unless the disclosure is updated.</p>}
    </div>
  );
}
