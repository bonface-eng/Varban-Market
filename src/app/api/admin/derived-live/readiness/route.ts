import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { ensureDerivedLiveReady, validateDerivedLiveApproval } from "@/app/lib/server/derived-live-execution";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const domains = ["legal", "regulatory", "compliance", "operations", "risk", "statistical", "durableWorker", "marketModel"];

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    await ensureDerivedLiveReady(db);
    const [controlSnap, houseSnap, reserveSnap, liabilitySnap, deadSettlement, deadAutomation, releaseProposalSnap, modelProposalSnap, treasuryProposalSnap, ...proposalSnaps] = await Promise.all([
      db.doc("systemControls/derivedLiveTrading").get(),
      db.doc("derivedLiveAccounts/house").get(),
      db.doc("derivedLiveAccounts/houseLiabilityReserve").get(),
      db.doc("derivedLiveAccounts/openLiability").get(),
      db.collection("derivedLiveSettlementQueue").where("state", "==", "DEAD").limit(1).get(),
      db.collection("derivedLiveAutomationQueue").where("state", "==", "DEAD").limit(1).get(),
      db.doc("derivedLiveReleaseProposals/current").get(),
      db.doc("derivedLiveModelValidationProposal/current").get(),
      db.doc("derivedLiveTreasuryProposal/current").get(),
      ...domains.map(domain => db.doc("derivedLiveApprovalProposals/" + domain).get()),
    ]);
    const control = controlSnap.data() || {};
    const approvals = Object.fromEntries(domains.map(domain => [domain, {
      approved: control.approvals?.[domain]?.approved === true,
      expiresAt: control.approvals?.[domain]?.expiresAt || null,
    }]));
    const gate = validateDerivedLiveApproval(control);
    const preflight = validateDerivedLiveApproval({ ...control, enabled: true, killSwitchActive: false });
    const evidence = Object.fromEntries(domains.map((domain, index) => {
      const proposal = proposalSnaps[index]?.data() || {};
      return [domain, {
        status: proposal.status || "NOT_SUBMITTED",
        submittedAt: proposal.submittedAt || null,
        expiresAt: proposal.expiresAt || null,
        submittedBy: proposal.proposedBy || null,
        evidenceRef: proposal.evidenceRef || null,
      }];
    }));
    const releaseProposal = releaseProposalSnap.data() || {};
    return NextResponse.json({
      enabled: gate.allowed, blockedReason: gate.reason,
      preflightAllowed: preflight.allowed, preflightBlockedReason: preflight.reason,
      masterSwitch: {
        enabled: control.enabled === true && control.killSwitchActive !== true,
        killSwitchActive: control.killSwitchActive === true,
        state: control.releaseControl?.state || "DISABLED",
        changedAt: control.releaseControl?.enabledAt || control.releaseControl?.changedAt || null,
        requestedBy: releaseProposal.status === "PENDING_REVIEW" ? releaseProposal.requestedBy : null,
        requestPending: releaseProposal.status === "PENDING_REVIEW" && Number(releaseProposal.expiresAt) > Date.now(),
        requestExpiresAt: releaseProposal.expiresAt || null,
      },
      evidence,
      deploymentFlags: {
        liveExecution: true,
        liveAutomations: true,
      },
      approvals,
      treasury: {
        status: control.treasury?.status || treasuryProposalSnap.data()?.status || "NOT_RECONCILED",
        evidenceRef: control.treasury?.evidenceRef || treasuryProposalSnap.data()?.evidenceRef || null,
        reconciliationId: control.treasury?.reconciliationId || null,
        houseBalance: Number(houseSnap.data()?.balance || 0),
        houseLiabilityReserve: Number(reserveSnap.data()?.balance || 0),
        openLiability: Number(liabilitySnap.data()?.balance || 0),
      },
      workers: {
        settlement: control.worker?.status || "UNKNOWN",
        settlementHeartbeatAt: control.worker?.lastHeartbeatAt || null,
        settlementDeadLetters: deadSettlement.size,
        automation: control.worker?.strategyStatus || "UNKNOWN",
        automationHeartbeatAt: control.worker?.lastStrategyHeartbeatAt || null,
        automationDeadLetters: deadAutomation.size,
      },
      modelValidation: {
        status: control.modelValidation?.status || modelProposalSnap.data()?.status || "NOT_VALIDATED",
        evidenceRef: control.modelValidation?.evidenceRef || modelProposalSnap.data()?.evidenceRef || null,
        reviewer: control.modelValidation?.independentReviewer || null,
        validationCases: Array.isArray(control.modelValidation?.validationMatrix) ? control.modelValidation.validationMatrix.length : 0,
      },
      checkedAt: Date.now(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Derived live readiness]", error);
    return NextResponse.json({ error: "Could not read Derived live readiness." }, { status: 503 });
  }
}
