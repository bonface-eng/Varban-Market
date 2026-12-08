import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyUser } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { AUTOMATION_TEMPLATES } from "@/app/lib/automations/catalog";
import { createWalletJournalInTransaction } from "@/app/lib/server/wallet-ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    const templateId = typeof body?.templateId === "string" ? body.templateId : "";
    if (!AUTOMATION_TEMPLATES.some(item => item.id === templateId)) {
      return NextResponse.json({ error: "Select a valid automation strategy." }, { status: 400 });
    }

    const db = getAdminFirestore();
    const pricingRef = db.doc("systemSettings/automationPricing");
    const userRef = db.doc(`users/${user.uid}`);
    const entitlementRef = userRef.collection("automationEntitlements").doc(templateId);
    const paymentId = randomUUID();
    const paymentRef = userRef.collection("transactions").doc(paymentId);
    const now = Date.now();

    const result = await db.runTransaction(async tx => {
      const [pricingSnap, userSnap, entitlementSnap] = await Promise.all([
        tx.get(pricingRef), tx.get(userRef), tx.get(entitlementRef),
      ]);
      if (!userSnap.exists) throw new Error("ACCOUNT_NOT_FOUND");
      if (entitlementSnap.exists && entitlementSnap.data()?.status === "active") {
        return { purchased: true, alreadyOwned: true, priceUsd: Number(entitlementSnap.data()?.priceUsd || 0), balance: Number(userSnap.data()?.balance || 0) };
      }
      const pricing = pricingSnap.data() || {};
      const item = pricing.prices?.[templateId];
      if (pricing.enabled !== true || item?.enabled !== true) throw new Error("AUTOMATION_NOT_FOR_SALE");
      const priceUsd = Number(item.priceUsd);
      if (!Number.isFinite(priceUsd) || priceUsd < 0 || priceUsd > 1000 || Math.round(priceUsd * 100) !== priceUsd * 100) {
        throw new Error("INVALID_AUTOMATION_PRICE");
      }
      const userData = userSnap.data() || {};
      const balance = Number(userData.balance || 0);
      if (!Number.isFinite(balance) || balance < priceUsd) throw new Error("INSUFFICIENT_FUNDS");
      const nextBalance = Math.round((balance - priceUsd) * 100) / 100;
      tx.update(userRef, { balance: nextBalance, balanceUpdatedAt: now });
      tx.set(entitlementRef, {
        templateId, status: "active", priceUsd, currency: "USD",
        purchasedAt: now, paymentId, billing: "one_time_per_strategy",
      });
      tx.create(paymentRef, {
        id: paymentId, type: "Automation Purchase", method: "WALLET",
        status: "Confirmed", currency: "USD", amount: priceUsd,
        automationTemplateId: templateId, ref: `AUTO-${paymentId.slice(0, 10).toUpperCase()}`,
        timestamp: now, createdAt: now, completedAt: now, updatedAt: now,
      });
      createWalletJournalInTransaction(tx, {
        uid: user.uid, transactionId: paymentId, event: "AUTOMATION_PURCHASE",
        amount: priceUsd, source: "WALLET_AUTOMATION_PURCHASE", createdAt: now,
        metadata: { templateId },
        lines: [
          { account: "customer_wallet_liability", debitCents: Math.round(priceUsd * 100), creditCents: 0 },
          { account: "automation_revenue", debitCents: 0, creditCents: Math.round(priceUsd * 100) },
        ],
      });
      return { purchased: true, alreadyOwned: false, priceUsd, balance: nextBalance };
    });

    return NextResponse.json({ ok: true, ...result }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND") return NextResponse.json({ error: "Your account is not ready. Refresh and try again." }, { status: 404 });
    if (error instanceof Error && error.message === "AUTOMATION_NOT_FOR_SALE") return NextResponse.json({ error: "This automation is not currently available for purchase." }, { status: 409 });
    if (error instanceof Error && error.message === "INVALID_AUTOMATION_PRICE") return NextResponse.json({ error: "This automation has an invalid price. Contact support." }, { status: 503 });
    if (error instanceof Error && error.message === "INSUFFICIENT_FUNDS") return NextResponse.json({ error: "Your real wallet balance is insufficient. Add funds to your wallet and try again." }, { status: 402 });
    console.error("[Automation purchase]", error);
    return NextResponse.json({ error: "The automation purchase could not be completed. Your wallet has not been charged." }, { status: 503 });
  }
}
