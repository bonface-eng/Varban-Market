import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { ensureDerivedLiveReady, validateDerivedLiveApproval } from "@/app/lib/server/derived-live-execution";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const action = String(body?.action || "");
    if (!["disable", "request-enable", "approve-enable"].includes(action)) {
      return NextResponse.json({ error: "Choose disable, request-enable or approve-enable." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const controlRef = db.doc("systemControls/derivedLiveTrading");
    const proposalRef = db.doc("derivedLiveReleaseProposals/current");
    const now = Date.now();

    if (action === "disable") {
      await db.runTransaction(async tx => {
        tx.set(controlRef, {
          enabled: false, killSwitchActive: true,
          releaseControl: { state: "DISABLED", changedBy: admin.uid, changedAt: now },
        }, { merge: true });
        tx.set(proposalRef, { status: "CANCELLED", cancelledBy: admin.uid, cancelledAt: now }, { merge: true });
        tx.set(db.collection("derivedLiveAudit").doc(), {
          event: "ADMIN_LIVE_TRADING_DISABLED", actorUid: admin.uid, at: now, source: "ADMIN_CONTROL_PANEL",
        });
      });
      return NextResponse.json({ ok: true, state: "DISABLED" }, { headers: { "Cache-Control": "no-store" } });
    }

    await controlRef.set({
      enabled: true,
      killSwitchActive: false,
      releaseControl: { state: "ENABLED", requestedBy: admin.uid, enabledBy: admin.uid, enabledAt: now },
    }, { merge: true });
    await ensureDerivedLiveReady(db);
    await proposalRef.set({ status: "APPROVED", approvedBy: admin.uid, approvedAt: now }, { merge: true });
    await db.collection("derivedLiveAudit").doc().set({
      event: "ADMIN_LIVE_TRADING_ENABLED", actorUid: admin.uid, at: now, source: "ADMIN_CONTROL_PANEL",
    });
    const controlSnap = await controlRef.get();
    const gate = validateDerivedLiveApproval(controlSnap.data());
    if (!gate.allowed) {
      return NextResponse.json({ error: "Live trading cannot be enabled: " + gate.reason }, { status: 409 });
    }
    return NextResponse.json({ ok: true, state: "ENABLED", enabledAt: now }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "RELEASE_REVIEW_PENDING") return NextResponse.json({ error: "An enable request is already awaiting a second administrator." }, { status: 409 });
    if (code === "RELEASE_PROPOSAL_MISSING" || code === "RELEASE_PROPOSAL_EXPIRED") return NextResponse.json({ error: "A current enable request is required." }, { status: 409 });
    if (code === "RELEASE_FOUR_EYES_REQUIRED" || code === "RELEASE_ASSIGNED_ADMIN_MISMATCH") return NextResponse.json({ error: "The assigned requester and a different assigned final-approval administrator must complete the two-person release." }, { status: 403 });
    if (code.startsWith("RELEASE_GATE_CHANGED:")) return NextResponse.json({ error: code.slice("RELEASE_GATE_CHANGED:".length) }, { status: 409 });
    console.error("[Derived live admin control]", error);
    return NextResponse.json({ error: "Could not update the live-trading control." }, { status: 503 });
  }
}
