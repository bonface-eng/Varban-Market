import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyUser } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { AUTOMATION_TEMPLATES } from "@/app/lib/automations/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const db = getAdminFirestore();
    const [pricingSnap, entitlementsSnap, userSnap] = await Promise.all([
      db.doc("systemSettings/automationPricing").get(),
      db.collection("users").doc(user.uid).collection("automationEntitlements").get(),
      db.doc(`users/${user.uid}`).get(),
    ]);
    const config = pricingSnap.data() || {};
    const prices = config.prices || {};
    const entitlements = entitlementsSnap.docs
      .filter(item => item.data().status === "active")
      .map(item => item.id);
    return NextResponse.json({
      enabled: config.enabled === true,
      currency: "USD",
      prices: Object.fromEntries(AUTOMATION_TEMPLATES.map(item => [item.id, {
        enabled: config.enabled === true && prices[item.id]?.enabled === true,
        priceUsd: Number(prices[item.id]?.priceUsd || 0),
      }])),
      entitlements,
      balance: Number(userSnap.data()?.balance || 0),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Automation pricing]", error);
    return NextResponse.json({ error: "Automation access information is temporarily unavailable." }, { status: 503 });
  }
}
