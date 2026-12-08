import { randomBytes, randomUUID, createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { getMpesaConfig, initiateMpesaStkPush, normalizeKenyanPhone, hashMpesaCallbackToken } from "@/app/lib/server/mpesa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const round2 = (value: number) => Math.round(value * 100) / 100;

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const config = getMpesaConfig();
    const idempotencyKey = req.headers.get("idempotency-key") || "";
    if (idempotencyKey.length < 16 || idempotencyKey.length > 128) {
      return NextResponse.json({ error: "A valid idempotency key is required. Please retry from the wallet." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid payment request." }, { status: 400 });
    const amountKes = Number((body as Record<string, unknown>).amountKes);
    if (!Number.isSafeInteger(amountKes) || amountKes < config.minAmountKes || amountKes > config.maxAmountKes) {
      return NextResponse.json({ error: `Enter an amount between KES ${config.minAmountKes.toLocaleString("en-KE")} and KES ${config.maxAmountKes.toLocaleString("en-KE")}.` }, { status: 400 });
    }
    const amountUsd = round2(amountKes / config.kesPerUsd);
    if (!Number.isFinite(amountUsd) || amountUsd <= 0) return NextResponse.json({ error: "The configured exchange rate does not support this amount." }, { status: 503 });

    const db = getAdminFirestore();
    const userRef = db.doc(`users/${user.uid}`);
    const transactionId = randomUUID();
    const paymentRef = userRef.collection("transactions").doc(transactionId);
    const idempotencyId = createHash("sha256").update(idempotencyKey).digest("hex");
    const idempotencyRef = userRef.collection("mpesaIdempotency").doc(idempotencyId);
    const callbackToken = randomBytes(32).toString("base64url");
    const callbackTokenHash = hashMpesaCallbackToken(callbackToken);
    const callbackRef = db.doc(`mpesaCallbackTokens/${callbackTokenHash}`);
    const now = Date.now();

    const userBeforeReservation = await userRef.get();
    if (!userBeforeReservation.exists) throw new Error("ACCOUNT_NOT_FOUND");
    const walletProfile = userBeforeReservation.data() || {};
    const phone = normalizeKenyanPhone(walletProfile.profile?.phone || walletProfile.phoneNumber || walletProfile.profile?.phoneNumber);
    const profileName = [
      walletProfile.fullName,
      [walletProfile.firstName, walletProfile.lastName].filter(Boolean).join(" "),
      walletProfile.displayName,
      walletProfile.username,
    ].find(value => typeof value === "string" && value.trim()) as string | undefined;
    // Daraja AccountReference accepts a short reference, not a free-form
    // customer display name. Use a normalized customer-name reference while
    // retaining the Firebase UID on the server-side payment record.
    const customerAccountReference = (profileName || config.accountReference)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 12)
      .toUpperCase() || "VARBAN";
    const reservation = await db.runTransaction(async tx => {
      const [userSnap, idempotencySnap] = await Promise.all([tx.get(userRef), tx.get(idempotencyRef)]);
      if (!userSnap.exists) throw new Error("ACCOUNT_NOT_FOUND");
      if (idempotencySnap.exists) {
        const prior = idempotencySnap.data() || {};
        return { created: false, transactionId: String(prior.transactionId || "") };
      }
      tx.create(paymentRef, {
        id: transactionId,
        type: "Deposit",
        method: "MPESA",
        provider: "SAFARICOM_DARAJA",
        status: "Initiating",
        providerState: "INITIATING",
        mode: "REAL",
        isDemo: false,
        currency: "USD",
        amount: amountUsd,
        amountKes,
        providerCurrency: "KES",
        exchangeRateKesPerUsd: config.kesPerUsd,
        phoneNumber: phone,
        customerName: profileName ? profileName.trim().slice(0, 120) : null,
        accountReference: customerAccountReference,
        ref: transactionId,
        timestamp: now,
        createdAt: now,
        promptAttemptedAt: now,
        updatedAt: now,
      });
      tx.create(idempotencyRef, { transactionId, createdAt: now });
      tx.create(callbackRef, { uid: user.uid, transactionId, createdAt: now });
      tx.set(userRef, { mpesaPendingPaymentId: transactionId }, { merge: true });
      return { created: true, transactionId };
    });

    if (!reservation.created) {
      const priorRef = userRef.collection("transactions").doc(reservation.transactionId);
      const prior = await priorRef.get();
      const priorStatus = String(prior.data()?.status || "Pending");
      return NextResponse.json({
        ok: true,
        reused: true,
        paymentId: reservation.transactionId,
        status: priorStatus,
        message: "This request has already been submitted. Check the existing payment record.",
      }, { status: 200, headers: { "Cache-Control": "no-store" } });
    }

    try {
      const response = await initiateMpesaStkPush({
        phone,
        amountKes,
        callbackToken,
        accountReference: customerAccountReference,
        description: "Varban wallet deposit",
      });
      await db.runTransaction(async tx => {
        const current = await tx.get(paymentRef);
        if (!current.exists || current.data()?.status === "Confirmed") return;
        tx.update(paymentRef, {
          status: "Pending",
          providerState: "PENDING",
          merchantRequestId: response.merchantRequestId,
          checkoutRequestId: response.checkoutRequestId,
          customerMessage: response.customerMessage,
          promptSentAt: Date.now(),
          updatedAt: Date.now(),
        });
      });
      return NextResponse.json({
        ok: true,
        paymentId: transactionId,
        status: "Pending",
        amountKes,
        amountUsd,
        exchangeRateKesPerUsd: config.kesPerUsd,
        promptAccepted: true,
        accountReference: customerAccountReference,
        message: response.customerMessage,
      }, { status: 202, headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      // Preserve the failed/uncertain attempt for audit and manual review, but
      // never leave it as the user's active pending-payment pointer. A new
      // request uses a new idempotency key and may be initiated immediately.
      await db.runTransaction(async tx => {
        const [current, userSnap] = await Promise.all([tx.get(paymentRef), tx.get(userRef)]);
        if (current.exists && current.data()?.status !== "Confirmed") {
          tx.update(paymentRef, {
            status: "InitiationUnknown",
            providerState: "INITIATION_UNKNOWN",
            initiationError: error instanceof Error ? error.message.slice(0, 200) : "Unknown provider response",
            updatedAt: Date.now(),
          });
        }
        if (userSnap.exists && userSnap.data()?.mpesaPendingPaymentId === transactionId) {
          tx.update(userRef, { mpesaPendingPaymentId: null });
        }
      });
      console.error("[M-Pesa initiation]", error);
      return NextResponse.json({
        error: "We could not confirm whether Safaricom received the request. The attempt has been retained for review; you may retry or contact support with this reference.",
        paymentId: transactionId,
        status: "InitiationUnknown",
      }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND") return NextResponse.json({ error: "Your wallet profile is not ready. Refresh and try again." }, { status: 404 });
    console.error("[M-Pesa STK Push]", error);
    if (error instanceof Error && error.message.startsWith("Enter a valid Kenyan")) return NextResponse.json({ error: error.message }, { status: 400 });
    const message = error instanceof Error && messageIsConfigurationError(error.message)
      ? "M-Pesa is not configured for this deployment. No payment was initiated."
      : "We could not start the M-Pesa payment. Please try again later.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

function messageIsConfigurationError(message: string) {
  return /MPESA_|Daraja|Safaricom authentication|shortcode|exchange rate|HTTPS/i.test(message);
}
