import "server-only";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { queryMpesaStk } from "@/app/lib/server/mpesa";
import { createWalletJournalInTransaction } from "@/app/lib/server/wallet-ledger";

export interface MpesaCallbackDetails {
  amount?: number;
  phone?: string;
  receipt?: string;
  transactionDate?: string | number;
}

export async function reconcileMpesaPayment(uid: string, transactionId: string, callback?: MpesaCallbackDetails) {
  const db = getAdminFirestore();
  const userRef = db.doc(`users/${uid}`);
  const paymentRef = userRef.collection("transactions").doc(transactionId);
  const initial = await paymentRef.get();
  if (!initial.exists) throw new Error("PAYMENT_NOT_FOUND");
  const payment = initial.data() || {};
  if (payment.status === "Confirmed") return { status: "Confirmed", alreadySettled: true };
  if (payment.status === "Failed" || payment.status === "Cancelled") return { status: String(payment.status), alreadySettled: true };
  const checkoutRequestId = String(payment.checkoutRequestId || "");
  if (!checkoutRequestId) return { status: String(payment.status || "InitiationUnknown"), alreadySettled: false };

  const provider = await queryMpesaStk(checkoutRequestId);
  const resultCode = String(provider.ResultCode ?? "");
  if (resultCode !== "0") {
    // A missing ResultCode means Safaricom has not produced a terminal query
    // result yet. Any explicit non-zero ResultCode is a terminal failure,
    // including insufficient funds, subscriber lock, expiry, push failure,
    // and incorrect PIN responses.
    if (!resultCode) return { status: "Pending", alreadySettled: false };
    await db.runTransaction(async tx => {
      const [current, userSnap] = await Promise.all([tx.get(paymentRef), tx.get(userRef)]);
      if (!current.exists || current.data()?.status === "Confirmed") return;
      const providerState = resultCode === "1032"
        ? "CANCELLED"
        : resultCode === "1037"
          ? "TIMEOUT"
          : "FAILED";
      tx.update(paymentRef, {
        status: "Failed",
        providerState,
        providerResultCode: resultCode,
        providerResultDescription: String(provider.ResultDesc || provider.ResponseDescription || "").slice(0, 240),
        updatedAt: Date.now(),
      });
      if (userSnap.exists && userSnap.data()?.mpesaPendingPaymentId === transactionId) {
        tx.update(userRef, { mpesaPendingPaymentId: null });
      }
    });
    return { status: "Failed", alreadySettled: false };
  }

  const expectedKes = Number(payment.amountKes);
  const expectedPhone = String(payment.phoneNumber || "");
  if (!Number.isInteger(expectedKes) || expectedKes < 1 || !/^254[17]\d{8}$/.test(expectedPhone)) {
    throw new Error("PAYMENT_RECORD_INVALID");
  }
  if (callback?.amount !== undefined && callback.amount !== expectedKes) throw new Error("CALLBACK_AMOUNT_MISMATCH");
  if (callback?.phone && callback.phone !== expectedPhone) throw new Error("CALLBACK_PHONE_MISMATCH");

  const now = Date.now();
  const settled = await db.runTransaction(async tx => {
    const [paymentSnap, userSnap] = await Promise.all([tx.get(paymentRef), tx.get(userRef)]);
    if (!paymentSnap.exists || !userSnap.exists) throw new Error("PAYMENT_NOT_FOUND");
    const current = paymentSnap.data() || {};
    if (current.status === "Confirmed") return false;
    if (current.status === "Failed" || current.status === "Cancelled") return false;
    const userData = userSnap.data() || {};
    const amountUsd = Number(current.amount);
    const currentBalance = Number(userData.balance || 0);
    if (!Number.isFinite(amountUsd) || amountUsd <= 0 || !Number.isFinite(currentBalance)) throw new Error("PAYMENT_RECORD_INVALID");
    tx.update(paymentRef, {
      status: "Confirmed",
      providerState: "SUCCESS",
      providerResultCode: "0",
      providerResultDescription: String(provider.ResultDesc || provider.ResponseDescription || "Payment confirmed by Safaricom").slice(0, 240),
      ref: callback?.receipt || current.ref || checkoutRequestId,
      receiptNumber: callback?.receipt || null,
      transactionDate: callback?.transactionDate || null,
      completedAt: now,
      updatedAt: now,
    });
    tx.set(userRef, {
      balance: Math.round((currentBalance + amountUsd) * 100) / 100,
      balanceUpdatedAt: now,
      ...(userData.mpesaPendingPaymentId === transactionId ? { mpesaPendingPaymentId: null } : {}),
    }, { merge: true });
    createWalletJournalInTransaction(tx, {
      uid, transactionId, event: "DEPOSIT_SETTLED", amount: amountUsd,
      source: "MPESA_STK_QUERY_VERIFIED", createdAt: now,
      metadata: { provider: "SAFARICOM_DARAJA", checkoutRequestId },
      lines: [
        { account: "provider_clearing", debitCents: Math.round(amountUsd * 100), creditCents: 0 },
        { account: "customer_wallet_liability", debitCents: 0, creditCents: Math.round(amountUsd * 100) },
      ],
    });
    return true;
  });
  return { status: "Confirmed", alreadySettled: !settled };
}
