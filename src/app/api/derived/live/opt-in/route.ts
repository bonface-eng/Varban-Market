
import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { validateDerivedLiveApproval } from "@/app/lib/server/derived-live-execution";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body.enabled !== "boolean") {
      return NextResponse.json({ error: "Choose whether to enable or disable Derived live trading." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const userRef = db.doc(`users/${user.uid}`);
    const controlRef = db.doc("systemControls/derivedLiveTrading");
    const result = await db.runTransaction(async tx => {
      const [userSnap, controlSnap] = await Promise.all([tx.get(userRef), tx.get(controlRef)]);
      if (!userSnap.exists) throw new Error("ACCOUNT_NOT_FOUND");
      const account = userSnap.data() || {};
      if (account.status?.accountStatus === "Suspended" || account.status?.accountStatus === "Closed") {
        throw new Error("ACCOUNT_RESTRICTED");
      }
      if (body.enabled === true) {
        // Evaluate the platform gate for an accurate response; consent may still be saved
        // while execution is unavailable. Every order independently rechecks this gate.
        const gate = validateDerivedLiveApproval(controlSnap.data());
        const disclosureVersion = String(controlSnap.data()?.requiredDisclosureVersion || "2026-11-18");
        if (body.riskAcknowledged !== true || body.disclosureVersion !== disclosureVersion) {
          throw new Error("RISK_DISCLOSURE_REQUIRED");
        }
        tx.update(userRef, {
          "tradingPermissions.derivedLiveTrading": true,
          derivedLiveTradingConsent: {
            accepted: true, riskAcknowledged: true, disclosureVersion,
            acceptedAt: Date.now(), ip: null,
          },
        });
        return { enabled: true, executionAvailable: gate.allowed, availabilityReason: gate.reason };
      }
      // Keep a current acknowledgement when the user merely disables live trading.
      tx.update(userRef, { "tradingPermissions.derivedLiveTrading": false });
      return { enabled: false };
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code.startsWith("LIVE_GATE_CLOSED:")) return NextResponse.json({ error: code.slice("LIVE_GATE_CLOSED:".length) }, { status: 403 });
    if (["KYC_REQUIRED", "RISK_DISCLOSURE_REQUIRED"].includes(code)) return NextResponse.json({ error: code }, { status: 403 });
    if (code === "ACCOUNT_NOT_FOUND") return NextResponse.json({ error: "Account not found." }, { status: 404 });
    console.error("[Derived live opt-in]", error);
    return NextResponse.json({ error: "Could not update live-trading permission." }, { status: 503 });
  }
}
