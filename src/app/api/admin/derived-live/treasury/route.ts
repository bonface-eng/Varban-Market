import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const validDocumentReference = (value: unknown) =>
  typeof value === "string" && !/^[a-f0-9]{64}$/i.test(value.trim()) && /^[A-Za-z0-9][A-Za-z0-9 ._/#-]{2,127}$/.test(value.trim());

export async function POST(req: NextRequest) {
  try {
    const user = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const action = String(body?.action || "");
    if (!["submit", "approve"].includes(action)) return NextResponse.json({ error: "Choose submit or approve." }, { status: 400 });
    const db = getAdminFirestore();
    const profileRef = db.doc(`derivedLiveTreasuryApprovers/${user.uid}`);
    const proposalRef = db.doc("derivedLiveTreasuryProposal/current");
    const controlRef = db.doc("systemControls/derivedLiveTrading");
    const houseRef = db.doc("derivedLiveAccounts/house");
    const houseReserveRef = db.doc("derivedLiveAccounts/houseLiabilityReserve");
    const openLiabilityRef = db.doc("derivedLiveAccounts/openLiability");
    const profileSnap = await profileRef.get();
    const profile = profileSnap.data() || {};
    if (!profileSnap.exists || profile.active !== true) return NextResponse.json({ error: "You are not assigned to the Derived treasury reconciliation process." }, { status: 403 });
    const now = Date.now();

    if (action === "submit") {
      if (profile.canSubmit !== true) return NextResponse.json({ error: "Treasury evidence submission is not assigned to your role." }, { status: 403 });
      const amount = Math.round(Number(body.amount) * 100) / 100;
      const externalReference = String(body.externalReference || "").trim();
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000 ||
          externalReference.length < 6 || externalReference.length > 128 ||
          !validDocumentReference(body.evidenceRef)) {
        return NextResponse.json({ error: "Provide a positive USD balance, bank transfer reference and the bank document's official reference number." }, { status: 400 });
      }
      await db.runTransaction(async tx => {
        const [prior, house] = await Promise.all([tx.get(proposalRef), tx.get(houseRef)]);
        if (Number(house.data()?.balance || 0) > 0 || house.data()?.reconciliationId) throw new Error("TREASURY_ALREADY_INITIALIZED");
        if (prior.exists && prior.data()?.status === "PENDING_REVIEW") throw new Error("TREASURY_REVIEW_PENDING");
        tx.set(proposalRef, {
          status: "PENDING_REVIEW", submittedBy: user.uid, submitterEmail: user.email,
          amount, currency: "USD", externalReference,
          evidenceRef: String(body.evidenceRef).trim(),
          submittedAt: now, expiresAt: now + 7 * 86400_000,
        });
      });
      return NextResponse.json({ ok: true, status: "PENDING_REVIEW", amount, currency: "USD" });
    }

    if (profile.canApprove !== true) return NextResponse.json({ error: "Independent treasury verification is not assigned to your role." }, { status: 403 });
    const result = await db.runTransaction(async tx => {
      const [proposalSnap, houseSnap, reserveSnap, liabilitySnap, auditSnap, ledgerSnap] = await Promise.all([
        tx.get(proposalRef), tx.get(houseRef), tx.get(houseReserveRef), tx.get(openLiabilityRef), tx.get(db.collection("derivedLiveAudit").limit(1)), tx.get(db.collection("derivedLiveLedger").limit(1)),
      ]);
      if (!proposalSnap.exists) throw new Error("TREASURY_PROPOSAL_NOT_FOUND");
      const proposal = proposalSnap.data() || {};
      if (proposal.status !== "PENDING_REVIEW" || Number(proposal.expiresAt) <= now) throw new Error("TREASURY_PROPOSAL_EXPIRED");
      if (proposal.submittedBy === user.uid) throw new Error("TREASURY_FOUR_EYES_REQUIRED");
      if ((Number(houseSnap.data()?.balance || 0) > 0) || houseSnap.data()?.reconciliationId ||
          Number(reserveSnap.data()?.balance || 0) > 0 || Number(liabilitySnap.data()?.balance || 0) > 0 || !auditSnap.empty) {
        throw new Error("TREASURY_ALREADY_INITIALIZED");
      }
      const reconciliationId = createHash("sha256").update(`${proposal.externalReference}:${proposal.amount}:${proposal.evidenceRef}`).digest("hex").slice(0, 32);
      const treasury = {
        status: "RECONCILED", reconciliationId, verifiedHouseBalance: Number(proposal.amount),
        evidenceRef: String(proposal.evidenceRef),
        reconciledBy: String(proposal.submittedBy), verifiedBy: user.uid,
        reconciledAt: new Date(now).toISOString(), externalReference: String(proposal.externalReference),
      };
      tx.set(houseRef, { balance: Number(proposal.amount), currency: "USD", reconciliationId,
        source: "EXTERNAL_BANK_RECONCILIATION", fundedAt: now, updatedAt: now }, { merge: true });
      tx.set(houseReserveRef, { balance: 0, currency: "USD", reconciliationId, updatedAt: now }, { merge: true });
      tx.set(openLiabilityRef, { balance: 0, currency: "USD", reconciliationId, updatedAt: now }, { merge: true });
      tx.set(controlRef, { treasury }, { merge: true });
      tx.update(proposalRef, { status: "RECONCILED", verifiedBy: user.uid, verifiedAt: now, reconciliationId });
      return { reconciliationId, verifiedHouseBalance: Number(proposal.amount), currency: "USD" };
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "TREASURY_FOUR_EYES_REQUIRED") return NextResponse.json({ error: "The submitter cannot independently verify their own bank evidence." }, { status: 403 });
    if (code === "TREASURY_REVIEW_PENDING") return NextResponse.json({ error: "A treasury reconciliation is already awaiting review." }, { status: 409 });
    if (code === "TREASURY_ALREADY_INITIALIZED") return NextResponse.json({ error: "Initial treasury funding is already recorded. Use a separately reviewed reconciliation process; this endpoint cannot reset a live bankroll." }, { status: 409 });
    if (code === "TREASURY_PROPOSAL_NOT_FOUND" || code === "TREASURY_PROPOSAL_EXPIRED") return NextResponse.json({ error: "A current pending treasury proposal is required." }, { status: 409 });
    console.error("[Derived treasury reconciliation]", error);
    return NextResponse.json({ error: "Could not reconcile the house bankroll." }, { status: 503 });
  }
}
