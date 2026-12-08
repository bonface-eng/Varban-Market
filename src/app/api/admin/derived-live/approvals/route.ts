import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const DOMAINS = ["legal", "regulatory", "compliance", "operations", "risk", "statistical", "durableWorker", "marketModel"] as const;
const validDocumentReference = (value: unknown) =>
  typeof value === "string" && !/^[a-f0-9]{64}$/i.test(value.trim()) && /^[A-Za-z0-9][A-Za-z0-9 ._/#-]{2,127}$/.test(value.trim());

export async function POST(req: NextRequest) {
  try {
    const user = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const domain = String(body?.domain || "");
    const action = String(body?.action || "");
    if (!DOMAINS.includes(domain as any) || !["submit", "approve"].includes(action)) {
      return NextResponse.json({ error: "Choose a valid approval domain and action." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const profileRef = db.doc(`derivedLiveApprovers/${user.uid}`);
    const proposalRef = db.doc(`derivedLiveApprovalProposals/${domain}`);
    const controlRef = db.doc("systemControls/derivedLiveTrading");
    const profileSnap = await profileRef.get();
    const profile = profileSnap.data() || {};
    if (!profileSnap.exists || profile.active !== true) return NextResponse.json({ error: "You are not assigned as a Derived live approval reviewer." }, { status: 403 });
    const now = Date.now();

    if (action === "submit") {
      if (!Array.isArray(profile.canSubmitDomains) || !profile.canSubmitDomains.includes(domain)) {
        return NextResponse.json({ error: "You are not authorized to submit evidence for this domain." }, { status: 403 });
      }
      if (!validDocumentReference(body.evidenceRef)) {
        return NextResponse.json({ error: "Enter the document's official reference number (3–128 characters). Do not upload the document." }, { status: 400 });
      }
      const expiresAt = Date.parse(String(body.expiresAt || ""));
      if (!Number.isFinite(expiresAt) || expiresAt <= now || expiresAt > now + 365 * 86400_000) {
        return NextResponse.json({ error: "Approval expiry must be within the next 365 days." }, { status: 400 });
      }
      await db.runTransaction(async tx => {
        const prior = await tx.get(proposalRef);
        if (prior.exists && prior.data()?.status === "PENDING_REVIEW" && Number(prior.data()?.expiresAt) > now) {
          throw new Error("APPROVAL_ALREADY_PENDING");
        }
        tx.set(controlRef, { approvals: { [domain]: { approved: false, invalidatedAt: now, pendingReview: true } } }, { merge: true });
        tx.set(proposalRef, {
          domain, status: "PENDING_REVIEW", proposedBy: user.uid, proposerEmail: user.email,
          evidenceRef: String(body.evidenceRef).trim(),
          summary: String(body.summary || "").slice(0, 1000), submittedAt: now, expiresAt,
        });
      });
      return NextResponse.json({ ok: true, status: "PENDING_REVIEW", domain });
    }

    if (!Array.isArray(profile.canApproveDomains) || !profile.canApproveDomains.includes(domain)) {
      return NextResponse.json({ error: "You are not authorized to approve this domain." }, { status: 403 });
    }
    const approved = await db.runTransaction(async tx => {
      const [proposalSnap, controlSnap] = await Promise.all([tx.get(proposalRef), tx.get(controlRef)]);
      if (!proposalSnap.exists) throw new Error("APPROVAL_PROPOSAL_NOT_FOUND");
      const proposal = proposalSnap.data() || {};
      if (proposal.status !== "PENDING_REVIEW" || Number(proposal.expiresAt) <= now) throw new Error("APPROVAL_PROPOSAL_EXPIRED");
      if (proposal.proposedBy === user.uid) throw new Error("FOUR_EYES_REVIEW_REQUIRED");
      const record = {
        approved: true, approvedBy: String(proposal.proposedBy), reviewedBy: user.uid,
        evidenceRef: String(proposal.evidenceRef),
        approvedAt: now, expiresAt: new Date(Number(proposal.expiresAt)).toISOString(),
      };
      tx.set(controlRef, { approvals: { [domain]: record } }, { merge: true });
      tx.update(proposalRef, { status: "APPROVED", reviewedBy: user.uid, reviewedAt: now });

      return { domain, approvedAt: now };
    });
    return NextResponse.json({ ok: true, ...approved });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "FOUR_EYES_REVIEW_REQUIRED") return NextResponse.json({ error: "The submitter cannot approve their own evidence." }, { status: 403 });
    if (code === "APPROVAL_ALREADY_PENDING") return NextResponse.json({ error: "This domain already has evidence awaiting independent review." }, { status: 409 });
    if (code === "APPROVAL_PROPOSAL_NOT_FOUND" || code === "APPROVAL_PROPOSAL_EXPIRED") return NextResponse.json({ error: "A current pending evidence proposal is required." }, { status: 409 });
    console.error("[Derived live approval workflow]", error);
    return NextResponse.json({ error: "Could not update the approval workflow." }, { status: 503 });
  }
}
