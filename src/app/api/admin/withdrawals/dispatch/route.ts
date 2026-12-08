import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { getMpesaConfig, normalizeKenyanPhone } from "@/app/lib/server/mpesa";
import { getB2CConfig, hashB2CToken, initiateMpesaB2CPayout } from "@/app/lib/server/mpesa-b2c";
import { recordFirestoreUsage } from "@/app/lib/server/firestore-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const uid = String(body?.uid || "");
    const transactionId = String(body?.transactionId || "");
    const action = String(body?.action || "dispatch");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !/^[A-Za-z0-9_-]{1,128}$/.test(transactionId)) {
      return NextResponse.json({ error: "Invalid withdrawal reference." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const userRef = db.doc(`users/${uid}`);
    const paymentRef = userRef.collection("transactions").doc(transactionId);
    if (action !== "dispatch") return NextResponse.json({ error: "This endpoint only dispatches payouts. Use the withdrawal review endpoint to approve or reject first." }, { status: 400 });

    const config = getMpesaConfig();
    getB2CConfig();
    const snapshot = await paymentRef.get();
    if (!snapshot.exists) return NextResponse.json({ error: "Withdrawal not found." }, { status: 404 });
    const payment = snapshot.data() || {};
    const ownerProfile = (await userRef.get()).data() || {};
    if (String(ownerProfile.status?.verificationStatus || "") !== "Verified") {
      return NextResponse.json({ error: "The recipient account must complete KYC verification before payout." }, { status: 403 });
    }
    if (payment.status !== "Approved" || payment.payoutState !== "APPROVED_AWAITING_DISPATCH" || Number(payment.dispatchDueAt || payment.createdAt || payment.timestamp || 0) > Date.now()) {
      return NextResponse.json({ error: "This payout is not approved for dispatch. An administrator must approve it first; dispatch is a separate action." }, { status: 409 });
    }
    const amountKes = Number(payment.payoutAmountKes);
    const phone = normalizeKenyanPhone(payment.payoutPhone);
    if (!Number.isSafeInteger(amountKes) || amountKes < config.minAmountKes || amountKes > config.maxAmountKes ||
        !Number.isFinite(Number(payment.exchangeRateKesPerUsd)) || Number(payment.exchangeRateKesPerUsd) <= 0 ||
        Math.round(Number(payment.amount) * Number(payment.exchangeRateKesPerUsd)) !== amountKes) {
      return NextResponse.json({ error: "The locked payout amount or exchange rate is invalid." }, { status: 409 });
    }

    const dispatchLock = await db.runTransaction(async tx => {
      const [current, currentUser] = await Promise.all([tx.get(paymentRef), tx.get(userRef)]);
      const currentPayment = current.data() || {};
      if (!current.exists || !currentUser.exists || currentPayment.status !== "Approved" || currentPayment.payoutState !== "APPROVED_AWAITING_DISPATCH" || Number(currentPayment.dispatchDueAt || currentPayment.createdAt || currentPayment.timestamp || 0) > Date.now() || String(currentUser.data()?.status?.verificationStatus || "") !== "Verified") return false;
      tx.update(paymentRef, { payoutState: "DISPATCHING", dispatchStartedAt: Date.now(), dispatchedBy: admin.uid, updatedAt: Date.now() });
      return true;
    });
    if (!dispatchLock) return NextResponse.json({ error: "This withdrawal has already been actioned." }, { status: 409 });
    await recordFirestoreUsage(db, { operation: "withdrawals.admin_dispatch.claim", reads: 4, writes: 1 });

    const resultToken = randomBytes(32).toString("base64url");
    const timeoutToken = randomBytes(32).toString("base64url");
    const resultTokenRef = db.doc(`mpesaB2CCallbackTokens/${hashB2CToken(resultToken)}`);
    const timeoutTokenRef = db.doc(`mpesaB2CCallbackTokens/${hashB2CToken(timeoutToken)}`);
    let providerRequestStarted = false;
    const auditDispatch = async (actionType: string, details: Record<string, unknown>) => {
      try {
        await db.collection("adminLogs").add({
          category: "payout", timestamp: new Date(), adminEmail: admin.email, adminUid: admin.uid,
          actionType, targetUser: uid, details: { transactionId, ...details }, status: "success",
        });
      } catch (auditError) {
        console.error("[Admin withdrawal dispatch audit]", auditError);
      }
    };
    try {
      // Keep all post-lock setup inside this guarded block. A token-write failure
      // must not strand the withdrawal in DISPATCHING without an operator-visible state.
      await Promise.all([
        resultTokenRef.create({ uid, transactionId, callbackType: "RESULT", createdAt: Date.now() }),
        timeoutTokenRef.create({ uid, transactionId, callbackType: "TIMEOUT", createdAt: Date.now() }),
      ]);
      providerRequestStarted = true;
      const response = await initiateMpesaB2CPayout({
        amountKes, phone, resultToken, timeoutToken,
        remarks: `Varban withdrawal ${String(payment.ref || transactionId).slice(0, 30)}`,
        occasion: "Wallet withdrawal",
      });
      await paymentRef.update({
        status: "Payout Processing", payoutState: "PROCESSING",
        originatorConversationId: response.originatorConversationId,
        conversationId: response.conversationId,
        providerAcceptedAt: Date.now(), providerResponse: response.responseDescription,
        updatedAt: Date.now(),
      });
      await auditDispatch("WITHDRAWAL_PAYOUT_DISPATCHED", { amountKes, conversationId: response.conversationId });
      return NextResponse.json({ ok: true, status: "Payout Processing", payoutAmountKes: amountKes, conversationId: response.conversationId }, { status: 202 });
    } catch (error) {
      const payoutState = providerRequestStarted ? "INITIATION_UNKNOWN" : "DISPATCH_SETUP_FAILED";
      const status = providerRequestStarted ? "Payout Reconciliation Required" : "Payout Setup Failed";
      await paymentRef.update({
        status, payoutState,
        initiationError: error instanceof Error ? error.message.slice(0, 180) : "Unknown dispatch failure",
        updatedAt: Date.now(),
      });
      await auditDispatch(providerRequestStarted ? "WITHDRAWAL_PAYOUT_RECONCILIATION_REQUIRED" : "WITHDRAWAL_PAYOUT_SETUP_FAILED", {
        payoutState, error: error instanceof Error ? error.message.slice(0, 180) : "Unknown dispatch failure",
      });
      console.error("[M-Pesa B2C dispatch]", error);
      return NextResponse.json({
        error: providerRequestStarted
          ? "Safaricom's response was inconclusive. Do not dispatch again; reconcile this payout first."
          : "Payout setup failed before contacting Safaricom. This withdrawal requires administrative review before retrying.",
        status,
      }, { status: providerRequestStarted ? 502 : 503 });
    }
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "WITHDRAWAL_NOT_FOUND") return NextResponse.json({ error: "Withdrawal not found." }, { status: 404 });
    if (error instanceof Error && error.message === "WITHDRAWAL_NOT_REJECTABLE") return NextResponse.json({ error: "This withdrawal is no longer eligible for rejection." }, { status: 409 });
    if (error instanceof Error && error.message === "WITHDRAWAL_AMOUNT_INVALID") return NextResponse.json({ error: "The withdrawal amount is invalid; no refund was applied." }, { status: 422 });
    if (error instanceof Error && error.message === "WITHDRAWAL_BALANCE_INVALID") return NextResponse.json({ error: "The wallet balance is invalid; no refund was applied." }, { status: 422 });
    console.error("[Admin withdrawal dispatch]", error);
    return NextResponse.json({ error: "The withdrawal action could not be completed." }, { status: 503 });
  }
}
