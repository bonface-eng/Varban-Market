'use client';

import { useCallback, useEffect, useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { createClient } from "@/lib/supabase/client";
import { AlertTriangle, CheckCircle2, ClipboardCheck, FileCheck2, Landmark, Loader2, RefreshCw, ShieldCheck } from "lucide-react";

const DOMAINS = [
  ["legal", "Legal"],
  ["regulatory", "Regulatory"],
  ["compliance", "Compliance"],
  ["operations", "Operations"],
  ["risk", "Risk"],
  ["statistical", "Statistical"],
  ["durableWorker", "Durable worker"],
  ["marketModel", "Market model"],
] as const;

type Readiness = {
  enabled?: boolean;
  blockedReason?: string;
  deploymentFlags?: { liveExecution?: boolean; liveAutomations?: boolean };
  approvals?: Record<string, { approved: boolean; expiresAt?: string | null }>;
  workers?: { settlement?: string; settlementDeadLetters?: number; automation?: string; automationDeadLetters?: number };
  preflightAllowed?: boolean;
  preflightBlockedReason?: string;
  masterSwitch?: { enabled?: boolean; state?: string; requestPending?: boolean; requestedBy?: string | null };
  evidence?: Record<string, { status?: string; evidenceRef?: string | null }>;
  treasury?: { status?: string; evidenceRef?: string | null; houseBalance?: number; houseLiabilityReserve?: number; openLiability?: number };
  modelValidation?: { status?: string; evidenceRef?: string | null; validationCases?: number };
};

export default function DerivedManagementPage() {
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [evidenceReferences, setEvidenceReferences] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState("");
  const [modelEvidenceRef, setModelEvidenceRef] = useState("");
  const [treasuryEvidenceRef, setTreasuryEvidenceRef] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [modelJson, setModelJson] = useState("");
  const [treasuryAmount, setTreasuryAmount] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [message, setMessage] = useState("");
  const [requesterEmail, setRequesterEmail] = useState("");
  const [approverEmail, setApproverEmail] = useState("");
  const [savingReleaseAdmins, setSavingReleaseAdmins] = useState(false);
  const [releaseAdminsConfigured, setReleaseAdminsConfigured] = useState(false);
  const [busy, setBusy] = useState(false);

  const request = useCallback(async (url: string, body?: unknown) => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) throw new Error("Sign in with an administrator account.");
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) throw new Error("Your administrator session expired. Sign in again.");
    const response = await fetch(url, {
      method: body ? "POST" : "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [status, releaseAdmins] = await Promise.all([
        request("/api/admin/derived-live/readiness"),
        request("/api/admin/derived-live/release-administrators"),
      ]);
      setReadiness(status);
      setEvidenceReferences(current => Object.fromEntries(DOMAINS.map(([key]) => [
        key, current[key] || status.evidence?.[key]?.evidenceRef || "",
      ])));
      setModelEvidenceRef(current => current || status.modelValidation?.evidenceRef || "");
      setTreasuryEvidenceRef(current => current || status.treasury?.evidenceRef || "");
      setRequesterEmail(releaseAdmins.requesterEmail || "");
      setApproverEmail(releaseAdmins.approverEmail || "");
      setReleaseAdminsConfigured(releaseAdmins.configured === true);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load readiness.");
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

  const submitEvidenceForDomain = (domainKey: string) => run("Document reference submitted for independent review.", () => request("/api/admin/derived-live/approvals", {
    action: "submit", domain: domainKey, evidenceRef: evidenceReferences[domainKey] || "", summary,
    expiresAt: expiresAt ? new Date(expiresAt).toISOString() : "",
  }));

  const approveEvidence = (domainKey: string) => run("Approval recorded after independent review.", () => request("/api/admin/derived-live/approvals", { action: "approve", domain: domainKey }));

  const submitModel = () => run("Model validation reference submitted for independent review.", async () => {
    let validationMatrix: unknown;
    try { validationMatrix = JSON.parse(modelJson); } catch { throw new Error("Model validation must be valid JSON."); }
    if (!Array.isArray(validationMatrix)) throw new Error("The model validation JSON must be an array of cases.");
    return request("/api/admin/derived-live/model-validation", { action: "submit", evidenceRef: modelEvidenceRef, validationMatrix });
  });

  const approveModel = () => run("Model validation independently approved.", () => request("/api/admin/derived-live/model-validation", { action: "approve" }));

  const submitTreasury = () => run("Treasury funding evidence submitted for independent verification.", () => request("/api/admin/derived-live/treasury", {
    action: "submit", amount: Number(treasuryAmount), externalReference: bankReference, evidenceRef: treasuryEvidenceRef,
  }));

  const approveTreasury = () => run("Treasury reconciliation recorded. Verify the external bank transfer independently.", () => request("/api/admin/derived-live/treasury", { action: "approve" }));

  const approvedCount = Object.values(readiness?.approvals || {}).filter(item => item.approved).length;

  const controlAction = (action: "disable" | "request-enable" | "approve-enable") =>
    run(action === "disable" ? "Live trading disabled immediately." : action === "request-enable" ? "Enable request sent for a second administrator." : "Live trading enabled after independent administrator confirmation.", () =>
      request("/api/admin/derived-live/control", { action }));


  return (
    <AuthedLayout title="Derived Management" subtitle="Evidence governance, model validation, treasury reconciliation and release readiness">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#667085]">REAL-MONEY RELEASE GATE</p>
            <p className="mt-1 text-sm text-[#475467]">Enter each official document reference number, complete independent approvals, then request a two-administrator release. No document files are uploaded or stored by this workflow.</p>
          </div>
          <button onClick={() => void refresh()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#344054]"><RefreshCw className="h-4 w-4"/>Refresh status</button>
        </div>

        {message && <div role="status" className="rounded-lg border border-[#D0D5DD] bg-white p-3 text-sm text-[#344054]">{message}</div>}




        <section className="rounded-xl border border-[#E4E7EC] bg-white p-5">
          <div className="mb-2 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-[#475467]"/><h2 className="font-semibold text-[#101828]">Assigned release administrators</h2></div>
          <p className="mb-4 text-sm text-[#667085]">Assign the two named administrator accounts that control the final Derived live release. Admin 1 can request activation; Admin 2 must independently confirm it. Both accounts must sign in with verified email addresses and have administrator access plus a valid admin PIN session.</p>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-xs font-medium text-[#344054]">Admin 1 · Release requester
              <input type="email" autoComplete="off" value={requesterEmail} onChange={e => setRequesterEmail(e.target.value.trim().toLowerCase())} placeholder="requester@company.com" className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2.5"/>
            </label>
            <label className="text-xs font-medium text-[#344054]">Admin 2 · Final approver
              <input type="email" autoComplete="off" value={approverEmail} onChange={e => setApproverEmail(e.target.value.trim().toLowerCase())} placeholder="approver@company.com" className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2.5"/>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy || savingReleaseAdmins || !requesterEmail.includes("@") || !approverEmail.includes("@") || requesterEmail === approverEmail} onClick={async () => {
              setSavingReleaseAdmins(true); setMessage("");
              try {
                await request("/api/admin/derived-live/release-administrators", { requesterEmail, approverEmail });
                setReleaseAdminsConfigured(true);
                setMessage("The two release administrator emails have been saved.");
                await refresh();
              } catch (error) {
                setMessage(error instanceof Error ? error.message : "Could not save release administrator emails.");
              } finally { setSavingReleaseAdmins(false); }
            }} className="rounded-lg bg-[#101828] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{savingReleaseAdmins ? "Saving…" : "Save administrator emails"}</button>
            <span className="text-xs text-[#667085]">{releaseAdminsConfigured ? "Two release administrators configured" : "Activation remains blocked until both emails are assigned"}</span>
          </div>
          <p className="mt-3 text-xs text-[#667085]">For security, assignments cannot be changed while live trading is enabled or an activation request is pending. After initial setup, only one of the currently assigned administrators can change the pair.</p>
        </section>

        <section className="rounded-xl border border-[#E4E7EC] bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#667085]">Platform live-trading master switch</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-lg font-semibold text-[#101828]">{readiness?.masterSwitch?.enabled ? "Live trading is enabled" : "Live trading is disabled"}</p>
              <p className="mt-1 max-w-2xl text-xs text-[#667085]">Activation requires all eight approvals, current treasury reconciliation, healthy durable workers, valid model evidence and confirmation by a second administrator. Disable is immediate.</p>
              {!readiness?.preflightAllowed && <p className="mt-2 text-xs font-semibold text-[#B54708]">Not ready: {readiness?.preflightBlockedReason || "Readiness is still being checked."}</p>}
              {readiness?.masterSwitch?.requestPending && <p className="mt-2 text-xs font-semibold text-[#B54708]">Awaiting a different administrator's confirmation.</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {readiness?.masterSwitch?.enabled ? (
                <button disabled={busy} onClick={() => void controlAction("disable")} className="rounded-lg bg-[#B42318] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Disable live trading</button>
              ) : readiness?.masterSwitch?.requestPending ? (
                <button disabled={busy} onClick={() => void controlAction("approve-enable")} className="rounded-lg bg-[#101828] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Confirm enable (second admin)</button>
              ) : (
                <button disabled={busy || !readiness?.preflightAllowed} onClick={() => void controlAction("request-enable")} className="rounded-lg bg-[#101828] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Request live activation</button>
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Evidence approvals", `${approvedCount}/8`],
            ["Treasury", readiness?.treasury?.status || "UNKNOWN"],
            ["Statistical model", readiness?.modelValidation?.status || "UNKNOWN"],
            ["Live execution", readiness?.deploymentFlags?.liveExecution ? "FLAG ON" : "DISABLED"],
          ].map(([label, value]) => <div key={label} className="rounded-xl border border-[#E4E7EC] bg-white p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-[#667085]">{label}</p><p className="mt-2 text-lg font-semibold text-[#101828]">{value}</p></div>)}
        </section>

        <section className="rounded-xl border border-[#E4E7EC] bg-white p-5">
          <div className="mb-4 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-[#475467]"/><h2 className="font-semibold text-[#101828]">Eight-domain compliance document references</h2></div>
          <p className="mb-4 text-sm text-[#667085]">Enter the official reference number printed on each management document. Do not upload or attach files. Each domain is submitted separately and must be approved by a different assigned reviewer.</p>
          <label className="mb-4 block text-xs font-medium text-[#344054]">Document approval expiry
            <input type="datetime-local" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} className="mt-1 w-full max-w-md rounded-lg border border-[#D0D5DD] p-2.5"/>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {DOMAINS.map(([key, label]) => {
              const approved = readiness?.approvals?.[key]?.approved;
              const status = readiness?.evidence?.[key]?.status || "NOT_SUBMITTED";
              return <div key={key} className="rounded-lg border border-[#EAECF0] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#344054]">{label}</p>
                  <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${approved ? "bg-[#ECFDF3] text-[#027A48]" : "bg-[#FFFAEB] text-[#B54708]"}`}>{approved ? "Approved" : status.replaceAll("_", " ")}</span>
                </div>
                <label className="block text-xs font-medium text-[#344054]">Official document reference number
                  <input value={evidenceReferences[key] || ""} onChange={e => setEvidenceReferences(current => ({ ...current, [key]: e.target.value }))} maxLength={128} autoComplete="off" spellCheck={false} placeholder={`Enter ${label.toLowerCase()} document ref. no.`} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2.5 font-mono text-sm"/>
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busy || !expiresAt || (evidenceReferences[key] || "").trim().length < 3} onClick={() => void submitEvidenceForDomain(key)} className="rounded-lg bg-[#101828] px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50">Submit reference</button>
                  <button type="button" disabled={busy || status !== "PENDING_REVIEW"} onClick={() => void approveEvidence(key)} className="rounded-lg border border-[#D0D5DD] px-3 py-2 text-[11px] font-semibold text-[#344054] disabled:opacity-50">Approve as reviewer</button>
                </div>
              </div>;
            })}
          </div>
          <label className="mt-4 block text-xs font-medium text-[#344054]">Management summary (optional)
            <textarea value={summary} onChange={e => setSummary(e.target.value)} rows={2} maxLength={1000} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2.5"/>
          </label>
        </section>

        <section className="rounded-xl border border-[#E4E7EC] bg-white p-5">
          <div className="mb-2 flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-[#475467]"/><h2 className="font-semibold text-[#101828]">Statistical and market-model validation</h2></div>
          <p className="mb-3 text-sm text-[#667085]">Enter the official reference number for the independent model-validation report, then submit the per-case validation matrix. The server requires at least 1,000,000 observations per case, calibration within 0.5 percentage points and a 95% confidence interval containing the quoted probability.</p>
          <label className="mb-3 block text-xs font-medium text-[#344054]">Model-validation report reference number<input value={modelEvidenceRef} onChange={e => setModelEvidenceRef(e.target.value)} maxLength={128} placeholder="Enter the official report reference number" className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2.5 font-mono"/></label>
          <label className="text-xs font-medium text-[#344054]">Validation matrix JSON<textarea value={modelJson} onChange={e => setModelJson(e.target.value)} rows={7} placeholder={'[{"symbol":"...","type":"RISE_FALL","side":"RISE","digit":0,"duration":1,"unit":"ticks","sampleCount":1000000,"observedWinRate":0.5,"confidenceIntervalLow":0.499,"confidenceIntervalHigh":0.501}]'} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-3 font-mono text-xs"/></label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy || !modelJson || modelEvidenceRef.trim().length < 3} onClick={() => void submitModel()} className="rounded-lg bg-[#101828] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Submit model report</button>
            <button disabled={busy} onClick={() => void approveModel()} className="rounded-lg border border-[#D0D5DD] px-4 py-2.5 text-xs font-semibold text-[#344054] disabled:opacity-50">Approve model report</button>
          </div>
        </section>

        <section className="rounded-xl border border-[#E4E7EC] bg-white p-5">
          <div className="mb-2 flex items-center gap-2"><Landmark className="h-5 w-5 text-[#475467]"/><h2 className="font-semibold text-[#101828]">House bankroll reconciliation</h2></div>
          <p className="mb-4 text-sm text-[#667085]">Record externally funded company capital and the official reference number on the bank confirmation document. This workflow does not initiate a bank transfer or independently authenticate that reference; a different authorized treasury checker must verify it.</p>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-xs font-medium text-[#344054]">Bank confirmation document reference number<input value={treasuryEvidenceRef} onChange={e => setTreasuryEvidenceRef(e.target.value)} maxLength={128} placeholder="Enter the bank document reference number" className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2.5 font-mono"/></label>
            <label className="text-xs font-medium text-[#344054]">Verified external funding (USD)<input type="number" min="0.01" step="0.01" value={treasuryAmount} onChange={e => setTreasuryAmount(e.target.value)} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2.5"/></label>
            <label className="text-xs font-medium text-[#344054]">Bank transfer reference<input value={bankReference} onChange={e => setBankReference(e.target.value)} className="mt-1 w-full rounded-lg border border-[#D0D5DD] p-2.5"/></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy || !(Number(treasuryAmount) > 0) || bankReference.length < 6 || treasuryEvidenceRef.trim().length < 3} onClick={() => void submitTreasury()} className="rounded-lg bg-[#101828] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Submit funding evidence</button>
            <button disabled={busy} onClick={() => void approveTreasury()} className="rounded-lg border border-[#D0D5DD] px-4 py-2.5 text-xs font-semibold text-[#344054] disabled:opacity-50">Verify and reconcile</button>
          </div>
        </section>

        <section className="rounded-xl border border-[#E4E7EC] bg-[#F9FAFB] p-5">
          <div className="mb-3 flex items-center gap-2"><FileCheck2 className="h-5 w-5 text-[#475467]"/><h2 className="font-semibold text-[#101828]">Release readiness</h2></div>
          {readiness?.enabled ? <p className="flex items-center gap-2 text-sm font-semibold text-[#027A48]"><CheckCircle2 className="h-4 w-4"/>All server-side readiness checks currently pass.</p> : <p className="flex items-start gap-2 text-sm text-[#B54708]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0"/>{readiness?.blockedReason || "Readiness has not yet been established."}</p>}
          <div className="mt-3 grid gap-2 text-xs text-[#475467] sm:grid-cols-2">
            <p>Settlement worker: {readiness?.workers?.settlement || "Unknown"} · dead letters: {readiness?.workers?.settlementDeadLetters ?? "—"}</p>
            <p>Automation worker: {readiness?.workers?.automation || "Unknown"} · dead letters: {readiness?.workers?.automationDeadLetters ?? "—"}</p>
            <p>House bankroll: ${Number(readiness?.treasury?.houseBalance || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
            <p>Open liability: ${Number(readiness?.treasury?.openLiability || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
            <p>Validated model cases: {readiness?.modelValidation?.validationCases ?? 0}</p>
            <p>Live Automations flag: {readiness?.deploymentFlags?.liveAutomations ? "Enabled" : "Disabled"}</p>
          </div>
          {busy && <p className="mt-3 flex items-center gap-2 text-xs text-[#667085]"><Loader2 className="h-4 w-4 animate-spin"/>Updating governance records…</p>}
        </section>
      </div>
    </AuthedLayout>
  );
}
