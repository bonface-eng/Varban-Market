import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { evaluateExecutionReadiness } from "@/app/lib/server/trading/execution-readiness";
import { evaluateLiveGate } from "@/app/lib/server/trading/live-order-core";
import { getExecutionVenue } from "@/app/lib/server/trading/execution-venue";
import { ensureStandardLiveReady } from "@/app/lib/server/trading/live-orders";
import { ensureDerivedLiveReady, validateDerivedLiveApproval } from "@/app/lib/server/derived-live-execution";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Company demonstration readiness is an admin-only, read-only view.
 */
export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    await Promise.all([ensureStandardLiveReady(db), ensureDerivedLiveReady(db)]);
    const [companySnap, standardSnap, derivedSnap] = await Promise.all([
      db.doc("companyAccounts/varban-global-ibc").get(),
      db.doc("systemControls/execution").get(),
      db.doc("systemControls/derivedLiveTrading").get(),
    ]);

    const standardControl = standardSnap.data() || {};
    const venue = getExecutionVenue();
    const standardReadiness = evaluateExecutionReadiness(standardControl.readiness);
    const standardGate = evaluateLiveGate({
      envEnabled: true,
      control: standardControl,
      readiness: standardReadiness,
      venueAvailable: !!venue,
    });
    const derivedGate = validateDerivedLiveApproval(derivedSnap.data() || {});

    const company = companySnap.data() || {};
    return NextResponse.json({
      entity: {
        legalName: "Varban Global IBC",
        accountStatus: companySnap.exists ? String(company.status || "UNVERIFIED") : "NOT_PROVISIONED",
        accountReference: companySnap.exists ? String(company.accountReference || "") : null,
        currency: companySnap.exists ? String(company.currency || "USD") : "USD",
        fundingStatus: companySnap.exists ? String(company.fundingStatus || "NOT_RECONCILED") : "NOT_RECONCILED",
      },
      operators: {
        source: "Existing Firebase administrator accounts",
        adminPinRequired: true,
        companyAccountAccessConfigured: companySnap.exists && company.adminOperatorUids?.length > 0,
      },
      markets: {
        standard: {
          enabled: standardGate.allowed,
          deploymentFlag: true,
          venueRegistered: !!venue,
          blockers: standardGate.allowed ? [] : [standardGate.reason],
          readinessBlockers: standardReadiness.blockers,
        },
        derived: {
          enabled: derivedGate.allowed,
          deploymentFlag: true,
          blockers: derivedGate.allowed ? [] : [derivedGate.reason],
        },
      },
      safety: {
        readOnly: true,
        customerFundsAccessible: false,
        orderSubmissionAvailable: false,
        note: "This endpoint reports readiness only. It cannot enable trading or move funds.",
      },
      checkedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Company demonstration readiness]", error);
    return NextResponse.json({ error: "Could not read company demonstration readiness." }, { status: 503 });
  }
}
