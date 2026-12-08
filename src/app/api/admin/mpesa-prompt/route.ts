import { randomBytes, randomUUID, createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { getMpesaConfig, initiateMpesaStkPush, normalizeKenyanPhone, hashMpesaCallbackToken } from "@/app/lib/server/mpesa";
import { reconcileMpesaPayment } from "@/app/lib/server/mpesa-settlement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const PROMPT_COOLDOWN_MS = 2 * 60 * 1000;
const MAX_DAILY_PROMPTS = 20;
const PROMPT_RECONCILIATION_WINDOW_MS = 45 * 1000;

function errorResponse(error: unknown) {
  if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof Error && error.message === "PROMPT_COOLDOWN") return NextResponse.json({ error: "Wait two minutes before sending another admin M-Pesa prompt." }, { status: 429 });
  if (error instanceof Error && error.message === "PROMPT_DAILY_LIMIT") return NextResponse.json({ error: "The daily limit of 20 admin M-Pesa prompts has been reached." }, { status: 429 });
  if (error instanceof Error && error.message === "USER_NOT_FOUND") return NextResponse.json({ error: "The selected customer account was not found." }, { status: 404 });
  if (error instanceof Error && error.message === "PAYMENT_ALREADY_PENDING") return NextResponse.json({ error: "This customer already has an M-Pesa payment awaiting Safaricom confirmation. Check that payment before sending another prompt." }, { status: 409 });
  if (error instanceof Error && error.message.startsWith("Enter a valid Kenyan")) return NextResponse.json({ error: error.message }, { status: 400 });
  console.error("[Admin M-Pesa prompt]", error);
  return NextResponse.json({ error: "The M-Pesa prompt could not be completed. Check the payment status before retrying." }, { status: 503 });
}

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);

    if (body?.action === "release-unprompted-backlog") {
      if (body.confirmNoPromptDelivered !== true) {
        return NextResponse.json({ error: "Confirm that no STK prompt was delivered before releasing this backlog." }, { status: 400 });
      }
      const db = getAdminFirestore();
      const allTransactions = await db.collectionGroup("transactions").get();
      const candidates = allTransactions.docs.filter(doc => {
        const payment = doc.data() || {};
        return String(payment.type || "").toLowerCase().includes("deposit")
          && String(payment.method || "").toUpperCase() === "MPESA"
          && payment.provider === "SAFARICOM_DARAJA"
          && payment.status === "Pending"
          && !payment.checkoutRequestId
          && !payment.merchantRequestId
          && !payment.promptSentAt;
      });

      let released = 0;
      for (const candidate of candidates) {
        const userRef = candidate.ref.parent.parent;
        if (!userRef) continue;
        const paymentRef = candidate.ref;
        const now = Date.now();
        const wasReleased = await db.runTransaction(async tx => {
          const [paymentSnap, userSnap] = await Promise.all([tx.get(paymentRef), tx.get(userRef)]);
          if (!paymentSnap.exists || !userSnap.exists) return false;
          const payment = paymentSnap.data() || {};
          const stillEligible = String(payment.type || "").toLowerCase().includes("deposit")
            && String(payment.method || "").toUpperCase() === "MPESA"
            && payment.provider === "SAFARICOM_DARAJA"
            && payment.status === "Pending"
            && !payment.checkoutRequestId
            && !payment.merchantRequestId
            && !payment.promptSentAt;
          if (!stillEligible) return false;
          tx.update(paymentRef, {
            status: "Cancelled",
            providerState: "ADMIN_RELEASED_UNPROMPTED",
            adminReleasedAt: now,
            adminReleasedBy: admin.uid,
            adminReleaseReason: "Administrator confirmed no STK prompt was delivered",
            updatedAt: now,
          });
          if (userSnap.data()?.mpesaPendingPaymentId === paymentRef.id) {
            tx.update(userRef, { mpesaPendingPaymentId: null });
          }
          return true;
        });
        if (wasReleased) released += 1;
      }

      await db.collection("adminLogs").add({
        category: "finance",
        timestamp: new Date(),
        adminUid: admin.uid,
        adminEmail: admin.email || null,
        actionType: "ADMIN_MPESA_UNPROMPTED_BACKLOG_RELEASED",
        details: { scanned: candidates.length, released, skipped: candidates.length - released },
        status: "success",
      });
      return NextResponse.json({
        ok: true,
        scanned: candidates.length,
        released,
        skipped: candidates.length - released,
        message: released
          ? `Released ${released} unprompted pending M-Pesa record(s). Affected customers can initiate a new prompt.`
          : "No eligible unprompted pending M-Pesa records were found.",
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const config = getMpesaConfig();
    const uid = typeof body?.userId === "string" ? body.userId.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || body?.confirmLiveCharge !== true) {
      return NextResponse.json({ error: "Select a customer and explicitly confirm the live M-Pesa charge." }, { status: 400 });
    }
    const amountKes = Number(body.amountKes);
    if (!Number.isSafeInteger(amountKes) || amountKes < config.minAmountKes || amountKes > config.maxAmountKes) {
      return NextResponse.json({ error: `Enter an amount between KES ${config.minAmountKes.toLocaleString("en-KE")} and KES ${config.maxAmountKes.toLocaleString("en-KE")}.` }, { status: 400 });
    }
    const amountUsd = Math.round((amountKes / config.kesPerUsd) * 100) / 100;
    if (!Number.isFinite(amountUsd) || amountUsd <= 0) return NextResponse.json({ error: "The configured exchange rate does not support this amount." }, { status: 503 });

    const db = getAdminFirestore();
    const userRef = db.doc(`users/${uid}`);
    const userSnap = await userRef.get();
    if (!userSnap.exists) throw new Error("USER_NOT_FOUND");
    const userData = userSnap.data() || {};
    const profile = userData.profile || {};
    const phone = normalizeKenyanPhone(profile.phone || userData.phoneNumber || profile.phoneNumber);
    const fullName = [profile.fullName, [profile.firstName, profile.lastName].filter(Boolean).join(" "), userData.fullName, userData.displayName].find(v => typeof v === "string" && v.trim()) || "";
    const accountReference = String(fullName || config.accountReference).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 12).toUpperCase() || "VARBAN";

    const now = Date.now();
    const rateRef = db.collection("adminMpesaPromptRateLimits").doc(admin.uid);
    const paymentId = randomUUID();
    const paymentRef = userRef.collection("transactions").doc(paymentId);
    const callbackToken = randomBytes(32).toString("base64url");
    const callbackRef = db.doc(`mpesaCallbackTokens/${hashMpesaCallbackToken(callbackToken)}`);
    const idempotencyRef = userRef.collection("mpesaIdempotency").doc(createHash("sha256").update(`ADMIN:${admin.uid}:${paymentId}`).digest("hex"));

    const pendingId = String(userData.mpesaPendingPaymentId || "");
    if (pendingId) {
      const pendingRef = userRef.collection("transactions").doc(pendingId);
      const pendingSnap = await pendingRef.get();
      const pending = pendingSnap.data() || {};
      const pendingStatus = String(pending.status || "");
      if (pendingSnap.exists && ["Initiating", "Pending", "InitiationUnknown"].includes(pendingStatus)) {
        const startedAt = Number(pending.promptSentAt || pending.promptAttemptedAt || pending.createdAt || pending.timestamp || 0);
        if (!pending.checkoutRequestId || now - startedAt < PROMPT_RECONCILIATION_WINDOW_MS) throw new Error("PAYMENT_ALREADY_PENDING");
        // Reconcile before releasing a previous request. Provider unavailability is not cancellation.
        await reconcileMpesaPayment(uid, pendingId);
        const refreshed = (await pendingRef.get()).data() || {};
        if (["Initiating", "Pending", "InitiationUnknown"].includes(String(refreshed.status || ""))) throw new Error("PAYMENT_ALREADY_PENDING");
      }
    }

    await db.runTransaction(async tx => {
      const [currentUser, rateSnap] = await Promise.all([tx.get(userRef), tx.get(rateRef)]);
      if (!currentUser.exists) throw new Error("USER_NOT_FOUND");
      const rate = rateSnap.data() || {};
      const day = new Date(now).toISOString().slice(0, 10);
      const count = rate.day === day ? Number(rate.dailyCount || 0) : 0;
      if (Number(rate.lastPromptAt || 0) && now - Number(rate.lastPromptAt) < PROMPT_COOLDOWN_MS) throw new Error("PROMPT_COOLDOWN");
      if (count >= MAX_DAILY_PROMPTS) throw new Error("PROMPT_DAILY_LIMIT");
      const activeId = String(currentUser.data()?.mpesaPendingPaymentId || "");
      if (activeId) {
        const activeRef = userRef.collection("transactions").doc(activeId);
        const activeSnap = await tx.get(activeRef);
        if (activeSnap.exists && ["Initiating", "Pending", "InitiationUnknown"].includes(String(activeSnap.data()?.status || ""))) throw new Error("PAYMENT_ALREADY_PENDING");
      }
      tx.set(rateRef, { day, dailyCount: count + 1, lastPromptAt: now, updatedAt: now }, { merge: true });
      tx.create(paymentRef, {
        id: paymentId, type: "Deposit", method: "MPESA", provider: "SAFARICOM_DARAJA",
        status: "Initiating", providerState: "INITIATING", mode: "REAL", isDemo: false,
        currency: "USD", amount: amountUsd, amountKes, providerCurrency: "KES",
        exchangeRateKesPerUsd: config.kesPerUsd, phoneNumber: phone,
        customerName: String(fullName).slice(0, 120) || null, accountReference,
        ref: paymentId, timestamp: now, createdAt: now, promptAttemptedAt: now,
        initiatedByAdmin: admin.uid, updatedAt: now,
      });
      tx.create(callbackRef, { uid, transactionId: paymentId, createdAt: now });
      tx.create(idempotencyRef, { transactionId: paymentId, createdAt: now, source: "ADMIN" });
      tx.set(userRef, { mpesaPendingPaymentId: paymentId }, { merge: true });
    });

    try {
      const provider = await initiateMpesaStkPush({
        phone, amountKes, callbackToken, accountReference,
        description: "Varban wallet deposit",
      });
      await db.runTransaction(async tx => {
        const current = await tx.get(paymentRef);
        if (!current.exists || current.data()?.status === "Confirmed") return;
        tx.update(paymentRef, {
          status: "Pending", providerState: "PENDING",
          merchantRequestId: provider.merchantRequestId,
          checkoutRequestId: provider.checkoutRequestId,
          customerMessage: provider.customerMessage,
          promptSentAt: Date.now(), updatedAt: Date.now(),
        });
      });
      await db.collection("adminLogs").add({
        category: "finance", timestamp: new Date(), adminUid: admin.uid, adminEmail: admin.email,
        actionType: "ADMIN_MPESA_STK_PROMPT_SENT", targetUser: uid,
        details: { transactionId: paymentId, amountKes, amountUsd, phoneLast4: phone.slice(-4) },
        status: "success",
      });
      return NextResponse.json({
        ok: true, paymentId, status: "Pending", amountKes, amountUsd,
        phoneLast4: phone.slice(-4), userName: String(fullName || ""),
        message: provider.customerMessage,
      }, { status: 202, headers: { "Cache-Control": "no-store" } });
    } catch (providerError) {
      await paymentRef.update({
        status: "InitiationUnknown", providerState: "INITIATION_UNKNOWN",
        initiationError: providerError instanceof Error ? providerError.message.slice(0, 180) : "Unknown provider response",
        updatedAt: Date.now(),
      });
      console.error("[Admin M-Pesa provider initiation]", providerError);
      return NextResponse.json({
        error: "Safaricom's response was inconclusive. The payment is protected against duplicate prompts; check its status before retrying.",
        paymentId, status: "InitiationUnknown",
      }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const uid = req.nextUrl.searchParams.get("userId") || "";
    const paymentId = req.nextUrl.searchParams.get("paymentId") || "";
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !/^[0-9a-f-]{36}$/i.test(paymentId)) {
      return NextResponse.json({ error: "A valid customer and payment reference are required." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const ref = db.doc(`users/${uid}/transactions/${paymentId}`);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    const payment = snap.data() || {};
    if (payment.method !== "MPESA" || payment.provider !== "SAFARICOM_DARAJA") return NextResponse.json({ error: "This is not an M-Pesa deposit." }, { status: 400 });
    if (["Initiating", "Pending", "InitiationUnknown"].includes(String(payment.status || "")) && payment.checkoutRequestId) {
      await reconcileMpesaPayment(uid, paymentId);
    }
    const latest = (await ref.get()).data() || payment;
    return NextResponse.json({
      paymentId, status: String(latest.status || "Pending"),
      amountKes: Number(latest.amountKes || 0), amountUsd: Number(latest.amount || 0),
      receiptNumber: latest.receiptNumber || null,
      updatedAt: Number(latest.updatedAt || latest.completedAt || latest.createdAt || 0),
      credited: latest.status === "Confirmed",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
