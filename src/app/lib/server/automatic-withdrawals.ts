import "server-only";
import { randomBytes } from "node:crypto";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { normalizeKenyanPhone } from "@/app/lib/server/mpesa";
import { getB2CConfig, hashB2CToken, initiateMpesaB2CPayout } from "@/app/lib/server/mpesa-b2c";
import { recordFirestoreUsage } from "@/app/lib/server/firestore-usage";

export type AutoDispatchResult =
  | { ok: true; status: "Payout Processing"; payoutAmountKes: number }
  | { ok: false; status: "HELD_FOR_KYC" | "ALREADY_ACTIONED" | "RECONCILIATION_REQUIRED" | "NOT_FOUND" | "INVALID_PAYOUT"; message: string };

export async function autoDispatchWithdrawal(uid: string, transactionId: string): Promise<AutoDispatchResult> {
  const db = getAdminFirestore();
  const userRef = db.doc(`users/${uid}`);
  const paymentRef = userRef.collection("transactions").doc(transactionId);
  const [userSnap, paymentSnap] = await Promise.all([userRef.get(), paymentRef.get()]);
  if (!userSnap.exists || !paymentSnap.exists) return { ok: false, status: "NOT_FOUND", message: "Withdrawal or account was not found." };
  const profile = userSnap.data() || {};
  const payment = paymentSnap.data() || {};

  // Automatic payouts are limited to fully KYC-verified accounts.
  if (String(profile.status?.verificationStatus || "") !== "Verified") {
    return { ok: false, status: "HELD_FOR_KYC", message: "Your account verification must be complete before automatic withdrawal." };
  }
  if (payment.type !== "Withdrawal" || payment.mode !== "REAL" || payment.isDemo !== false) {
    return { ok: false, status: "INVALID_PAYOUT", message: "This transaction is not an eligible real-money withdrawal." };
  }
  if (payment.status !== "Pending Verification" || payment.payoutState !== "AWAITING_ADMIN_APPROVAL" || Number(payment.dispatchDueAt || payment.createdAt || payment.timestamp || 0) > Date.now()) {
    return { ok: false, status: "ALREADY_ACTIONED", message: "This withdrawal has already been actioned or is not awaiting approval." };
  }

  let settings;
  try { settings = getB2CConfig(); } catch {
    return { ok: false, status: "RECONCILIATION_REQUIRED", message: "Automatic M-Pesa payouts are not enabled or configured." };
  }
  const amountKes = Number(payment.payoutAmountKes);
  const amountUsd = Number(payment.amount);
  const rate = Number(payment.exchangeRateKesPerUsd);
  let phone: string;
  try { phone = normalizeKenyanPhone(payment.payoutPhone); } catch {
    return { ok: false, status: "INVALID_PAYOUT", message: "The saved recipient phone number is invalid." };
  }
  if (!Number.isSafeInteger(amountKes) || amountKes < settings.config.minAmountKes || amountKes > settings.config.maxAmountKes ||
      !Number.isFinite(amountUsd) || amountUsd <= 0 || !Number.isFinite(rate) || rate <= 0 ||
      Math.round(amountUsd * rate) !== amountKes) {
    return { ok: false, status: "INVALID_PAYOUT", message: "The locked payout amount or exchange rate is invalid." };
  }

  const resultToken = randomBytes(32).toString("base64url");
  const timeoutToken = randomBytes(32).toString("base64url");
  const resultTokenRef = db.doc(`mpesaB2CCallbackTokens/${hashB2CToken(resultToken)}`);
  const timeoutTokenRef = db.doc(`mpesaB2CCallbackTokens/${hashB2CToken(timeoutToken)}`);
  const now = Date.now();

  const claimed = await db.runTransaction(async tx => {
    const [currentSnap, currentUserSnap] = await Promise.all([tx.get(paymentRef), tx.get(userRef)]);
    if (!currentSnap.exists || !currentUserSnap.exists) return false;
    const current = currentSnap.data() || {};
    if (current.type !== "Withdrawal" || current.mode !== "REAL" || current.isDemo !== false || current.status !== "Pending Verification" || current.payoutState !== "AWAITING_ADMIN_APPROVAL" ||
        Number(current.dispatchDueAt || current.createdAt || current.timestamp || 0) > now ||
        String(currentUserSnap.data()?.status?.verificationStatus || "") !== "Verified") return false;
    tx.update(paymentRef, {
      status: "Payout Processing", payoutState: "DISPATCHING",
      dispatchStartedAt: now, dispatchMode: "AUTOMATIC", updatedAt: now,
    });
    return true;
  });
  if (!claimed) return { ok: false, status: "ALREADY_ACTIONED", message: "This withdrawal has already been actioned." };
  await recordFirestoreUsage(db, { operation: "withdrawals.auto_dispatch.claim", reads: 2, writes: 1 });

  try {
    await Promise.all([
      resultTokenRef.create({ uid, transactionId, callbackType: "RESULT", createdAt: now }),
      timeoutTokenRef.create({ uid, transactionId, callbackType: "TIMEOUT", createdAt: now }),
    ]);
    const response = await initiateMpesaB2CPayout({
      amountKes, phone, resultToken, timeoutToken,
      remarks: `Varban withdrawal ${String(payment.ref || transactionId).slice(0, 30)}`,
      occasion: "Wallet withdrawal",
    });
    await paymentRef.update({
      payoutState: "PROCESSING",
      originatorConversationId: response.originatorConversationId,
      conversationId: response.conversationId,
      providerAcceptedAt: Date.now(), providerResponse: response.responseDescription,
      updatedAt: Date.now(),
    });
    return { ok: true, status: "Payout Processing", payoutAmountKes: amountKes };
  } catch (error) {
    await paymentRef.update({
      payoutState: "INITIATION_UNKNOWN", status: "Payout Reconciliation Required",
      initiationError: error instanceof Error ? error.message.slice(0, 180) : "Unknown provider response",
      updatedAt: Date.now(),
    });
    console.error("[Automatic M-Pesa B2C dispatch]", error);
    return { ok: false, status: "RECONCILIATION_REQUIRED", message: "Safaricom's response was inconclusive. This payout must be reconciled before any retry." };
  }
}
