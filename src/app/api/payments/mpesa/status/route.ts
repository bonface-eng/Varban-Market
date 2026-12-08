import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { reconcileMpesaPayment } from "@/app/lib/server/mpesa-settlement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RECONCILABLE_STATUSES = new Set(["Initiating", "Pending", "InitiationUnknown"]);

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const paymentId = req.nextUrl.searchParams.get("paymentId") || "";
    if (!/^[0-9a-f-]{36}$/i.test(paymentId)) {
      return NextResponse.json({ error: "A valid payment reference is required." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const paymentRef = db.doc(`users/${user.uid}/transactions/${paymentId}`);
    const paymentSnap = await paymentRef.get();
    if (!paymentSnap.exists) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    const payment = paymentSnap.data() || {};
    if (payment.method !== "MPESA" || payment.provider !== "SAFARICOM_DARAJA") {
      return NextResponse.json({ error: "This is not an M-Pesa payment." }, { status: 400 });
    }

    let status = String(payment.status || "Pending");
    let reconciliationAttempted = false;
    const checkoutRequestId = String(payment.checkoutRequestId || "");

    // Safaricom may accept an STK request even when our outbound request times
    // out. The callback can also arrive before the initiation response is saved.
    // In either case, a later user-initiated status check must query Safaricom
    // whenever a CheckoutRequestID is available, not just for "Pending" rows.
    if (RECONCILABLE_STATUSES.has(status) && checkoutRequestId) {
      reconciliationAttempted = true;
      const result = await reconcileMpesaPayment(user.uid, paymentId);
      status = result.status;
    }

    const latest = (await paymentRef.get()).data() || payment;
    return NextResponse.json({
      ok: true,
      paymentId,
      status: String(latest.status || status),
      amountKes: Number(latest.amountKes || 0),
      amountUsd: Number(latest.amount || 0),
      receiptNumber: latest.receiptNumber || null,
      updatedAt: latest.updatedAt || latest.completedAt || latest.createdAt || null,
      reconciliationAttempted,
      awaitingCheckoutRequestId: RECONCILABLE_STATUSES.has(String(latest.status || status)) && !latest.checkoutRequestId,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "PAYMENT_NOT_FOUND") return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    console.error("[M-Pesa payment status]", error);
    return NextResponse.json({
      error: "We could not reach Safaricom to verify this payment. The transaction remains recorded for review; you may retry a new payment request.",
      retryable: true,
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
