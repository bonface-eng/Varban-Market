import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const email = (value: unknown) => String(value || "").trim().toLowerCase();
const validEvidenceRef = (value: unknown) => typeof value === "string" && value.trim().length >= 8 && value.trim().length <= 240;
const validHash = (value: unknown) => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
const positive = (value: unknown) => Number.isFinite(Number(value)) && Number(value) > 0;

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    const [controlSnap, proposalSnap, platformSnap] = await Promise.all([
      db.doc("systemControls/execution").get(),
      db.doc("standardLiveTreasuryProposals/current").get(),
      db.doc("settings/platform").get(),
    ]);
    const control = controlSnap.data() || {};
    const proposal = proposalSnap.data() || {};
    const platform = platformSnap.data() || {};
    const treasury = control.treasury || {};
    return NextResponse.json({
      treasury: {
        status: treasury.status || "NOT_RECONCILED",
        verifiedCapitalUsd: Number(treasury.verifiedCapitalUsd || 0),
        reconciliationId: treasury.reconciliationId || null,
        reconciledAt: treasury.reconciledAt || null,
        evidenceRef: treasury.evidenceRef || null,
        reconciledBy: treasury.reconciledBy || null,
        verifiedBy: treasury.verifiedBy || null,
      },
      houseRiskPolicy: control.houseRiskPolicy || null,
      spreadPolicy: {
        enabled: platform.houseLiquidityEnabled === true,
        spreadBps: Number(platform.standardSpreadBps || 0),
        minSpreadBps: Number(platform.minHouseSpreadBps || 0),
        maxSpreadBps: Number(platform.maxHouseSpreadBps || 0),
        version: Number(platform.spreadPolicyVersion || 0),
      },
      proposal: proposal.status === "PENDING_REVIEW" && Number(proposal.expiresAt) > Date.now()
        ? { status: proposal.status, expiresAt: proposal.expiresAt, submittedByEmail: proposal.submittedByEmail || null, verifiedCapitalUsd: proposal.verifiedCapitalUsd }
        : { status: proposal.status || "NONE" },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Standard treasury] Read failed", error);
    return NextResponse.json({ error: "Could not read Standard house treasury." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    if (!admin.emailVerified) return NextResponse.json({ error: "A verified administrator email is required." }, { status: 403 });
    const body = await req.json().catch(() => null);
    const action = String(body?.action || "");
    if (action !== "submit" && action !== "approve") {
      return NextResponse.json({ error: "Choose submit or approve." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const configSnap = await db.doc("standardLiveReleaseAdministrators/config").get();
    const config = configSnap.data() || {};
    const adminEmail = email(admin.email);
    if (!config.requesterEmail || !config.approverEmail || config.requesterEmail === config.approverEmail) {
      return NextResponse.json({ error: "Configure two distinct Standard live release administrators first." }, { status: 409 });
    }
    if (action === "submit" && adminEmail !== config.requesterEmail) {
      return NextResponse.json({ error: "Only the assigned treasury requester may submit a reconciliation." }, { status: 403 });
    }
    if (action === "approve" && adminEmail !== config.approverEmail) {
      return NextResponse.json({ error: "Only the separately assigned treasury approver may approve a reconciliation." }, { status: 403 });
    }

    const controlRef = db.doc("systemControls/execution");
    const proposalRef = db.doc("standardLiveTreasuryProposals/current");
    const platformRef = db.doc("settings/platform");
    const now = Date.now();

    if (action === "submit") {
      const verifiedCapitalUsd = Number(body?.verifiedCapitalUsd);
      const reconciliationId = String(body?.reconciliationId || "").trim();
      const evidenceRef = String(body?.evidenceRef || "").trim();
      const evidenceSha256 = String(body?.evidenceSha256 || "").trim().toLowerCase();
      const policy = body?.houseRiskPolicy || {};
      const spread = body?.spreadPolicy || {};
      if (!positive(verifiedCapitalUsd) || verifiedCapitalUsd > 1_000_000 ||
          reconciliationId.length < 8 || reconciliationId.length > 128 ||
          !validEvidenceRef(evidenceRef) || !validHash(evidenceSha256)) {
        return NextResponse.json({ error: "Provide the independently verified USD capital amount, reconciliation reference and SHA-256 evidence digest." }, { status: 400 });
      }
      const houseRiskPolicy = {
        maxGrossExposurePct: Number(policy.maxGrossExposurePct),
        maxInstrumentExposurePct: Number(policy.maxInstrumentExposurePct),
        maxSingleOrderUsd: Number(policy.maxSingleOrderUsd),
      };
      if (!positive(houseRiskPolicy.maxGrossExposurePct) || houseRiskPolicy.maxGrossExposurePct > 100 ||
          !positive(houseRiskPolicy.maxInstrumentExposurePct) || houseRiskPolicy.maxInstrumentExposurePct > houseRiskPolicy.maxGrossExposurePct ||
          !positive(houseRiskPolicy.maxSingleOrderUsd) || houseRiskPolicy.maxSingleOrderUsd > verifiedCapitalUsd) {
        return NextResponse.json({ error: "House exposure policy is outside the reconciled capital limits." }, { status: 400 });
      }
      const spreadPolicy = {
        spreadBps: Number(spread.spreadBps),
        minSpreadBps: Number(spread.minSpreadBps),
        maxSpreadBps: Number(spread.maxSpreadBps),
      };
      if (!positive(spreadPolicy.spreadBps) || !positive(spreadPolicy.minSpreadBps) ||
          !positive(spreadPolicy.maxSpreadBps) || spreadPolicy.maxSpreadBps > 500 ||
          spreadPolicy.minSpreadBps > spreadPolicy.spreadBps || spreadPolicy.spreadBps > spreadPolicy.maxSpreadBps) {
        return NextResponse.json({ error: "The Standard house spread policy must be ordered and no greater than 500 basis points." }, { status: 400 });
      }
      await db.runTransaction(async tx => {
        const [controlSnap, proposalSnap] = await Promise.all([tx.get(controlRef), tx.get(proposalRef)]);
        const control = controlSnap.data() || {};
        const prior = proposalSnap.data() || {};
        if (control.enabled === true && control.killSwitchActive !== true) throw new Error("STANDARD_TREASURY_LIVE_MUST_BE_DISABLED");
        if (prior.status === "PENDING_REVIEW" && Number(prior.expiresAt) > now) throw new Error("STANDARD_TREASURY_REVIEW_PENDING");
        tx.set(proposalRef, {
          status: "PENDING_REVIEW", verifiedCapitalUsd, reconciliationId,
          evidenceRef, evidenceSha256, houseRiskPolicy, spreadPolicy,
          submittedBy: admin.uid, submittedByEmail: adminEmail, submittedAt: now,
          expiresAt: now + 30 * 60 * 1000,
        });
        tx.set(db.collection("liveExecutionAudit").doc(), {
          event: "STANDARD_HOUSE_TREASURY_RECONCILIATION_SUBMITTED",
          actorUid: admin.uid, reconciliationId, verifiedCapitalUsd, at: now,
        });
      });
      return NextResponse.json({ ok: true, status: "PENDING_REVIEW", expiresAt: now + 30 * 60 * 1000 });
    }

    const result = await db.runTransaction(async tx => {
      const [controlSnap, proposalSnap, platformSnap] = await Promise.all([
        tx.get(controlRef), tx.get(proposalRef), tx.get(platformRef),
      ]);
      if (!proposalSnap.exists) throw new Error("STANDARD_TREASURY_PROPOSAL_MISSING");
      const proposal = proposalSnap.data() || {};
      const control = controlSnap.data() || {};
      const platform = platformSnap.data() || {};
      if (proposal.status !== "PENDING_REVIEW" || Number(proposal.expiresAt) <= now) throw new Error("STANDARD_TREASURY_PROPOSAL_EXPIRED");
      if (proposal.submittedBy === admin.uid || email(proposal.submittedByEmail) !== config.requesterEmail ||
          adminEmail !== config.approverEmail) throw new Error("STANDARD_TREASURY_FOUR_EYES_REQUIRED");
      if (control.enabled === true && control.killSwitchActive !== true) throw new Error("STANDARD_TREASURY_LIVE_MUST_BE_DISABLED");
      const treasury = {
        status: "RECONCILED", currency: "USD",
        verifiedCapitalUsd: Number(proposal.verifiedCapitalUsd),
        reconciliationId: String(proposal.reconciliationId),
        evidenceRef: String(proposal.evidenceRef),
        evidenceSha256: String(proposal.evidenceSha256),
        reconciledBy: String(proposal.submittedBy),
        verifiedBy: admin.uid,
        reconciledAt: now,
      };
      const readiness = control.readiness || {};
      const houseLiquidity = readiness.houseLiquidity || {};
      const spreadPolicyVersion = Math.max(0, Number(platform.spreadPolicyVersion || 0)) + 1;
      tx.set(controlRef, {
        treasury,
        houseRiskPolicy: proposal.houseRiskPolicy,
        readiness: {
          ...readiness,
          mode: "HOUSE_LIQUIDITY",
          houseLiquidity: {
            ...houseLiquidity, enabled: true, treasuryReconciled: true,
          },
        },
      }, { merge: true });
      tx.set(platformRef, {
        houseLiquidityEnabled: true,
        standardSpreadBps: Number(proposal.spreadPolicy.spreadBps),
        minHouseSpreadBps: Number(proposal.spreadPolicy.minSpreadBps),
        maxHouseSpreadBps: Number(proposal.spreadPolicy.maxSpreadBps),
        spreadPolicyVersion,
      }, { merge: true });
      tx.update(proposalRef, { status: "APPROVED", approvedBy: admin.uid, approvedByEmail: adminEmail, approvedAt: now });
      tx.set(db.collection("liveExecutionAudit").doc(), {
        event: "STANDARD_HOUSE_TREASURY_RECONCILED",
        actorUid: admin.uid, submittedBy: proposal.submittedBy,
        reconciliationId: treasury.reconciliationId, verifiedCapitalUsd: treasury.verifiedCapitalUsd, at: now,
      });
      return { status: "RECONCILED", verifiedCapitalUsd: treasury.verifiedCapitalUsd, reconciliationId: treasury.reconciliationId };
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    const messages: Record<string, string> = {
      STANDARD_TREASURY_LIVE_MUST_BE_DISABLED: "Disable Standard live trading before reconciling the house treasury.",
      STANDARD_TREASURY_REVIEW_PENDING: "A treasury reconciliation is already awaiting independent approval.",
      STANDARD_TREASURY_PROPOSAL_MISSING: "Submit a treasury reconciliation before approving it.",
      STANDARD_TREASURY_PROPOSAL_EXPIRED: "The treasury reconciliation proposal has expired.",
      STANDARD_TREASURY_FOUR_EYES_REQUIRED: "A different assigned administrator must independently approve this treasury reconciliation.",
    };
    if (messages[code]) return NextResponse.json({ error: messages[code] }, { status: 409 });
    console.error("[Standard treasury] Update failed", error);
    return NextResponse.json({ error: "Could not reconcile the Standard house treasury." }, { status: 503 });
  }
}
