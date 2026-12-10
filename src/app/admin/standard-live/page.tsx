'use client';

import { useCallback, useEffect, useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { createClient } from "@/lib/supabase/client";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck, UserRoundCog } from "lucide-react";

type State = {
  preflightAllowed?: boolean;
  blockers?: string[];
  deploymentFlag?: boolean;
  venueRegistered?: boolean;
  masterSwitch?: { enabled?: boolean; killSwitchActive?: boolean; state?: string; requestPending?: boolean; requestedByEmail?: string | null; requestExpiresAt?: number | null };
  administrators?: { requesterEmail?: string; approverEmail?: string; configured?: boolean };
  readiness?: { ready?: boolean; blockers?: string[] };
};
type TreasuryState = { treasury?: { status?: string; verifiedCapitalUsd?: number; reconciliationId?: string | null; reconciledAt?: number | null; evidenceRef?: string | null; reconciledBy?: string | null; verifiedBy?: string | null }; houseRiskPolicy?: any; spreadPolicy?: any; proposal?: { status?: string; expiresAt?: number; submittedByEmail?: string | null; verifiedCapitalUsd?: number } };

export default function StandardLiveGovernancePage() {
  const [state, setState] = useState<State | null>(null);
  const [requesterEmail, setRequesterEmail] = useState("");
  const [approverEmail, setApproverEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [treasury, setTreasury] = useState<TreasuryState | null>(null);
  const [capitalUsd, setCapitalUsd] = useState("");
  const [reconciliationId, setReconciliationId] = useState("");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [evidenceSha256, setEvidenceSha256] = useState("");
  const [maxGrossExposurePct, setMaxGrossExposurePct] = useState("");
  const [maxInstrumentExposurePct, setMaxInstrumentExposurePct] = useState("");
  const [maxSingleOrderUsd, setMaxSingleOrderUsd] = useState("");
  const [spreadBps, setSpreadBps] = useState("");
  const [minSpreadBps, setMinSpreadBps] = useState("");
  const [maxSpreadBps, setMaxSpreadBps] = useState("");

  const request = useCallback(async (url: string, body?: unknown) => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) throw new Error("Sign in with an administrator account.");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Your administrator session expired. Sign in again.");
    const response = await fetch(url, {
      method: body ? "POST" : "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Authorization: "Bearer " + session.access_token, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [data, treasuryData] = await Promise.all([
        request("/api/admin/standard-live/readiness"),
        request("/api/admin/standard-live/treasury"),
      ]);
      setState(data);
      setTreasury(treasuryData);
      setCapitalUsd(String(treasuryData.treasury?.verifiedCapitalUsd || ""));
      setReconciliationId(String(treasuryData.treasury?.reconciliationId || ""));
      setEvidenceRef(String(treasuryData.treasury?.evidenceRef || ""));
      setMaxGrossExposurePct(String(treasuryData.houseRiskPolicy?.maxGrossExposurePct || ""));
      setMaxInstrumentExposurePct(String(treasuryData.houseRiskPolicy?.maxInstrumentExposurePct || ""));
      setMaxSingleOrderUsd(String(treasuryData.houseRiskPolicy?.maxSingleOrderUsd || ""));
      setSpreadBps(String(treasuryData.spreadPolicy?.spreadBps || ""));
      setMinSpreadBps(String(treasuryData.spreadPolicy?.minSpreadBps || ""));
      setMaxSpreadBps(String(treasuryData.spreadPolicy?.maxSpreadBps || ""));
      setRequesterEmail(data.administrators?.requesterEmail || "");
      setApproverEmail(data.administrators?.approverEmail || "");
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load Forex live readiness.");
    }
  }, [request]);

  useEffect(() => { void refresh(); }, [refresh]);

  const run = async (label: string, task: () => Promise<unknown>) => {
    setBusy(true);
    setMessage("");
    try {
      await task();
      setMessage(label);
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  };

  const saveAdmins = () => run("Forex release administrators saved.", () =>
    request("/api/admin/standard-live/release-administrators", { requesterEmail, approverEmail }));
  const submitTreasury = () => run("Treasury reconciliation submitted for independent approval.", () =>
    request("/api/admin/standard-live/treasury", {
      action: "submit",
      verifiedCapitalUsd: Number(capitalUsd),
      reconciliationId,
      evidenceRef,
      evidenceSha256,
      houseRiskPolicy: {
        maxGrossExposurePct: Number(maxGrossExposurePct),
        maxInstrumentExposurePct: Number(maxInstrumentExposurePct),
        maxSingleOrderUsd: Number(maxSingleOrderUsd),
      },
      spreadPolicy: {
        spreadBps: Number(spreadBps),
        minSpreadBps: Number(minSpreadBps),
        maxSpreadBps: Number(maxSpreadBps),
      },
    }));
  const approveTreasury = () => run("House treasury reconciliation approved by the second administrator.", () =>
    request("/api/admin/standard-live/treasury", { action: "approve" }));

  const control = (action: "disable" | "request-enable" | "approve-enable") => run(
    action === "disable" ? "Forex live trading disabled immediately." :
    action === "request-enable" ? "Activation request sent for the second administrator." :
    "Forex live release approved.",
    () => request("/api/admin/standard-live/control", { action })
  );

  return (
    <AuthedLayout title="Forex Live Governance" subtitle="Standard Forex & Crypto release control and administrator assignments">
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-xl border border-[#E7E3E0] bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-[#F8F4EF] p-2"><ShieldCheck className="h-5 w-5 text-[#191719]" /></div>
              <div><h2 className="text-sm font-bold text-[#191719]">Forex & Crypto live release</h2><p className="mt-1 text-xs text-[#777477]">A separate two-person release process controls the Standard live execution switch.</p></div>
            </div>
            <button type="button" onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-lg border border-[#E7E3E0] px-3 py-2 text-xs font-semibold text-[#191719]"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-[#F7FBF7] p-3"><p className="text-[10px] uppercase tracking-wide text-[#777477]">Master switch</p><p className="mt-1 text-sm font-bold">{state?.masterSwitch?.enabled ? "Enabled" : "Disabled"}</p></div>
            <div className="rounded-lg bg-[#F7FBF7] p-3"><p className="text-[10px] uppercase tracking-wide text-[#777477]">Deployment flag</p><p className="mt-1 text-sm font-bold">{state?.deploymentFlag ? "Configured on" : "Off"}</p></div>
            <div className="rounded-lg bg-[#F7FBF7] p-3"><p className="text-[10px] uppercase tracking-wide text-[#777477]">Execution venue</p><p className="mt-1 text-sm font-bold">{state?.venueRegistered ? "Registered" : "Not registered"}</p></div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy || !state?.preflightAllowed || !state?.administrators?.configured || !!state?.masterSwitch?.requestPending} onClick={() => void control("request-enable")} className="rounded-lg bg-[#191719] px-4 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:bg-[#777477]">Request activation</button>
            <button type="button" disabled={busy || !state?.preflightAllowed || !state?.masterSwitch?.requestPending || !state?.administrators?.configured} onClick={() => void control("approve-enable")} className="rounded-lg border border-[#191719] px-4 py-2.5 text-xs font-bold text-[#191719] disabled:cursor-not-allowed disabled:opacity-40">Approve as second administrator</button>
            <button type="button" disabled={busy} onClick={() => void control("disable")} className="rounded-lg border border-[#D92D20] px-4 py-2.5 text-xs font-bold text-[#B42318] disabled:opacity-50">Disable immediately</button>
          </div>
          {state?.masterSwitch?.requestPending && <p className="mt-3 text-xs text-[#B54708]">A release request is pending from {state.masterSwitch.requestedByEmail || "the assigned requester"} and expires after 30 minutes.</p>}
          {message && <p role="status" className="mt-4 rounded-lg border border-[#E7E3E0] bg-[#F7FBF7] p-3 text-xs text-[#191719]">{message}</p>}
        </section>

        <section className="rounded-xl border border-[#E7E3E0] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-sm font-bold text-[#191719]">House treasury and exposure policy</h2><p className="mt-1 text-xs text-[#777477]">Record externally verified capital, independent evidence, risk capacity and the firm two-sided spread.</p></div>
            <span className="text-xs font-semibold text-[#191719]">{treasury?.treasury?.status || "NOT RECONCILED"}</span>
          </div>
          {treasury?.proposal?.status === "PENDING_REVIEW" && <p className="mt-3 text-xs text-[#B54708]">A treasury proposal from {treasury.proposal.submittedByEmail || "the requester"} is awaiting the second administrator.</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-semibold text-[#191719]">Verified capital (USD)<input value={capitalUsd} onChange={e => setCapitalUsd(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" placeholder="Externally reconciled amount" /></label>
            <label className="text-xs font-semibold text-[#191719]">Bank reconciliation reference<input value={reconciliationId} onChange={e => setReconciliationId(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" placeholder="Reference ID" /></label>
            <label className="text-xs font-semibold text-[#191719]">Evidence document reference<input value={evidenceRef} onChange={e => setEvidenceRef(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" placeholder="Statement or custody record" /></label>
            <label className="text-xs font-semibold text-[#191719] sm:col-span-2 lg:col-span-3">Evidence SHA-256 digest<input value={evidenceSha256} onChange={e => setEvidenceSha256(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 font-mono text-xs font-normal" placeholder="64-character SHA-256 digest" /></label>
            <label className="text-xs font-semibold text-[#191719]">Maximum gross exposure (%)<input value={maxGrossExposurePct} onChange={e => setMaxGrossExposurePct(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" /></label>
            <label className="text-xs font-semibold text-[#191719]">Maximum per-instrument exposure (%)<input value={maxInstrumentExposurePct} onChange={e => setMaxInstrumentExposurePct(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" /></label>
            <label className="text-xs font-semibold text-[#191719]">Maximum single-order liability (USD)<input value={maxSingleOrderUsd} onChange={e => setMaxSingleOrderUsd(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" /></label>
            <label className="text-xs font-semibold text-[#191719]">House spread (bps)<input value={spreadBps} onChange={e => setSpreadBps(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" /></label>
            <label className="text-xs font-semibold text-[#191719]">Minimum spread (bps)<input value={minSpreadBps} onChange={e => setMinSpreadBps(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" /></label>
            <label className="text-xs font-semibold text-[#191719]">Maximum spread (bps)<input value={maxSpreadBps} onChange={e => setMaxSpreadBps(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-[#E7E3E0] px-3 py-2 text-sm font-normal" /></label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void submitTreasury()} className="rounded-lg bg-[#191719] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40">Submit treasury reconciliation</button>
            <button type="button" disabled={busy || treasury?.proposal?.status !== "PENDING_REVIEW"} onClick={() => void approveTreasury()} className="rounded-lg border border-[#191719] px-4 py-2.5 text-xs font-bold text-[#191719] disabled:opacity-40">Approve as second administrator</button>
          </div>
          <p className="mt-3 text-[11px] text-[#777477]">Submission does not create capital. It records a claim for independent review. The assigned approver must verify the external bank/custody evidence. Standard live execution remains disabled until all release, data-rights, feed and production checks pass.</p>
        </section>

        <section className="rounded-xl border border-[#E7E3E0] bg-white p-5">
          <div className="flex items-center gap-3"><UserRoundCog className="h-5 w-5 text-[#191719]" /><div><h2 className="text-sm font-bold text-[#191719]">Assign the two release administrators</h2><p className="mt-1 text-xs text-[#777477]">The requester and final approver must be different, existing administrator accounts with verified email addresses and valid Admin PIN authorization.</p></div></div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-[#191719]">Administrator 1 · Release requester</span><input type="email" autoComplete="email" value={requesterEmail} onChange={e => setRequesterEmail(e.target.value)} placeholder="requester@company.com" className="w-full rounded-lg border border-[#E7E3E0] px-3 py-2.5 text-sm outline-none focus:border-[#777477]" /></label>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-[#191719]">Administrator 2 · Final approver</span><input type="email" autoComplete="email" value={approverEmail} onChange={e => setApproverEmail(e.target.value)} placeholder="approver@company.com" className="w-full rounded-lg border border-[#E7E3E0] px-3 py-2.5 text-sm outline-none focus:border-[#777477]" /></label>
          </div>
          <button type="button" disabled={busy || !requesterEmail.trim() || !approverEmail.trim()} onClick={() => void saveAdmins()} className="mt-4 rounded-lg border border-[#E7E3E0] px-4 py-2.5 text-xs font-bold text-[#191719] disabled:opacity-40">Save administrator assignments</button>
          <p className="mt-3 text-[11px] text-[#777477]">Assignments are audited. Once configured, only one of the currently assigned administrators can change them. They cannot be changed while Forex live trading is enabled or a release request is pending.</p>
        </section>

        <section className="rounded-xl border border-[#E7E3E0] bg-white p-5">
          <div className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-[#B54708]" /><h2 className="text-sm font-bold text-[#191719]">Outstanding go-live requirements</h2></div>
          {state?.blockers?.length ? <ul className="mt-3 space-y-2">{state.blockers.map((item, index) => <li key={index} className="flex gap-2 text-xs text-[#191719]"><span className="mt-0.5 text-[#B54708]">•</span><span>{item}</span></li>)}</ul> : <p className="mt-3 flex items-center gap-2 text-xs text-[#F36B0B]"><CheckCircle2 className="h-4 w-4" /> All Standard live preflight checks currently pass.</p>}
          <p className="mt-4 border-t border-[#E7EFE8] pt-3 text-[11px] text-[#777477]">This control does not register a venue, approve legal or compliance requirements, reconcile funds, or bypass deployment flags. Customer KYC, individual risk disclosure and opt-in remain separate requirements.</p>
        </section>
      </div>
    </AuthedLayout>
  );
}
