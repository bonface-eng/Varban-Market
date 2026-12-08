import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { evaluateExecutionReadiness } from "@/app/lib/server/trading/execution-readiness";
import { evaluateLiveGate } from "@/app/lib/server/trading/live-order-core";
import { getExecutionVenue } from "@/app/lib/server/trading/execution-venue";
import { houseTreasuryReadinessBlockers } from "@/app/lib/server/trading/house-liquidity-pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function standardGate(control: Record<string, any>) {
  const readiness = evaluateExecutionReadiness(control.readiness);
  return evaluateLiveGate({
    envEnabled: true,
    control,
    readiness,
    venueAvailable: !!getExecutionVenue(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const action = String(body?.action || "");
    if (!["disable", "request-enable", "approve-enable"].includes(action)) {
      return NextResponse.json({ error: "Choose disable, request-enable or approve-enable." }, { status: 400 });
    }

    const db = getAdminFirestore();
    const controlRef = db.doc("systemControls/execution");
    const proposalRef = db.doc("standardLiveReleaseProposals/current");
    const now = Date.now();

    if (action === "disable") {
      await db.runTransaction(async tx => {
        tx.set(controlRef, {
          enabled: false, killSwitchActive: true,
          releaseControl: { state: "DISABLED", changedBy: admin.uid, changedAt: now },
        }, { merge: true });
        tx.set(proposalRef, { status: "CANCELLED", cancelledBy: admin.uid, cancelledAt: now }, { merge: true });
        tx.set(db.collection("liveExecutionAudit").doc(), {
          event: "STANDARD_LIVE_TRADING_DISABLED", actorUid: admin.uid, at: now, source: "ADMIN_CONTROL_PANEL",
        });
      });
      return NextResponse.json({ ok: true, state: "DISABLED" }, { headers: { "Cache-Control": "no-store" } });
    }

    const controlSnap = await controlRef.get();
    const control = controlSnap.data() || {};
    const freshGate = standardGate({ ...control, enabled: true, killSwitchActive: false });
    if (!freshGate.allowed) {
      return NextResponse.json({ error: "Forex live trading cannot be enabled: " + freshGate.reason }, { status: 409 });
    }

    await db.runTransaction(async tx => {
      tx.set(controlRef, {
        enabled: true, killSwitchActive: false,
        releaseControl: { state: "ENABLED", enabledBy: admin.uid, enabledAt: now },
      }, { merge: true });
      tx.set(proposalRef, { status: "APPROVED", approvedBy: admin.uid, approvedAt: now }, { merge: true });
      tx.set(db.collection("liveExecutionAudit").doc(), {
        event: "STANDARD_LIVE_TRADING_ENABLED", actorUid: admin.uid, at: now, source: "ADMIN_CONTROL_PANEL",
      });
    });
    return NextResponse.json({ ok: true, state: "ENABLED", enabledAt: now }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Standard live admin control]", error);
    return NextResponse.json({ error: "Could not update Forex live-trading control." }, { status: 503 });
  }
}
