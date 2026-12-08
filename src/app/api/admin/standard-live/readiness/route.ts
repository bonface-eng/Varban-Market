import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { evaluateExecutionReadiness } from "@/app/lib/server/trading/execution-readiness";
import { evaluateLiveGate } from "@/app/lib/server/trading/live-order-core";
import { getExecutionVenue } from "@/app/lib/server/trading/execution-venue";
import { houseTreasuryReadinessBlockers } from "@/app/lib/server/trading/house-liquidity-pricing";

import { ensureStandardLiveReady } from "@/app/lib/server/trading/live-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    const [control, adminsSnap, proposalSnap] = await Promise.all([
      ensureStandardLiveReady(db),
      db.doc("standardLiveReleaseAdministrators/config").get(),
      db.doc("standardLiveReleaseProposals/current").get(),
    ]);
    const readiness = evaluateExecutionReadiness(control.readiness);
    const venue = getExecutionVenue();
    const preflight = evaluateLiveGate({
      envEnabled: true,
      control: { ...control, enabled: true, killSwitchActive: false },
      readiness, venueAvailable: !!venue,
    });
    const proposal = proposalSnap.data() || {};
    const admins = adminsSnap.data() || {};
    return NextResponse.json({
      preflightAllowed: preflight.allowed,
      blockers: [
        ...(!preflight.allowed && preflight.reason ? [preflight.reason] : []),
        ...readiness.blockers,
      ],
      deploymentFlag: true,
      venueRegistered: !!venue,
      masterSwitch: {
        enabled: control.enabled !== false && control.killSwitchActive !== true,
        killSwitchActive: control.killSwitchActive === true,
        state: control.releaseControl?.state || "ENABLED",
        requestPending: proposal.status === "PENDING_REVIEW" && Number(proposal.expiresAt) > Date.now(),
        requestedByEmail: proposal.status === "PENDING_REVIEW" ? proposal.requestedByEmail || null : null,
        requestExpiresAt: proposal.expiresAt || null,
      },
      administrators: {
        requesterEmail: admins.requesterEmail || "",
        approverEmail: admins.approverEmail || "",
        configured: Boolean(admins.requesterEmail && admins.approverEmail),
        updatedAt: admins.updatedAt || null,
      },
      readiness: { ready: readiness.ready, blockers: readiness.blockers },
      checkedAt: Date.now(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Standard live readiness]", error);
    return NextResponse.json({ error: "Could not read Forex live readiness." }, { status: 503 });
  }
}
