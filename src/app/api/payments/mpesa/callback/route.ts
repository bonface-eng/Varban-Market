import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { hashMpesaCallbackToken } from "@/app/lib/server/mpesa";
import { reconcileMpesaPayment } from "@/app/lib/server/mpesa-settlement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function callbackItems(value: unknown) {
  const items = Array.isArray(value) ? value : [];
  return Object.fromEntries(items
    .filter((item: any) => item && typeof item.Name === "string")
    .map((item: any) => [item.Name, item.Value]));
}

export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  if (token.length < 40 || token.length > 128) return NextResponse.json({ error: "Not found." }, { status: 404 });

  try {
    const db = getAdminFirestore();
    const tokenRef = db.doc(`mpesaCallbackTokens/${hashMpesaCallbackToken(token)}`);
    const tokenSnap = await tokenRef.get();
    if (!tokenSnap.exists) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const mapping = tokenSnap.data() || {};
    const uid = String(mapping.uid || "");
    const transactionId = String(mapping.transactionId || "");
    if (!uid || !transactionId) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const payload = await req.json().catch(() => null);
    const callback = (payload as any)?.Body?.stkCallback;
    if (!callback || typeof callback.CheckoutRequestID !== "string" || !callback.CheckoutRequestID) {
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Callback received." });
    }

    const paymentRef = db.doc(`users/${uid}/transactions/${transactionId}`);
    const paymentSnap = await paymentRef.get();
    if (!paymentSnap.exists) return NextResponse.json({ ResultCode: 0, ResultDesc: "Callback acknowledged." });
    const payment = paymentSnap.data() || {};
    const storedCheckoutId = String(payment.checkoutRequestId || "");
    if (storedCheckoutId && storedCheckoutId !== callback.CheckoutRequestID) {
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Callback acknowledged for review." });
    }
    // Recover a provider response lost after Safaricom accepted the request.
    // The callback URL contains a per-payment random capability token.
    if (!storedCheckoutId) {
      await paymentRef.update({
        checkoutRequestId: callback.CheckoutRequestID,
        merchantRequestId: typeof callback.MerchantRequestID === "string" ? callback.MerchantRequestID : null,
        status: "Pending",
        providerState: "PENDING",
        updatedAt: Date.now(),
      });
    }

    const resultCode = String(callback.ResultCode ?? "");
    if (resultCode !== "0") {
      // Treat callback failure as a notification only. Daraja STK Query is
      // authoritative before any terminal state is written.
      await reconcileMpesaPayment(uid, transactionId);
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Callback processed." });
    }

    const items = callbackItems(callback.CallbackMetadata?.Item);
    const amount = items.Amount === undefined ? undefined : Number(items.Amount);
    const phone = items.PhoneNumber === undefined ? undefined : String(items.PhoneNumber);
    const receipt = typeof items.MpesaReceiptNumber === "string" ? items.MpesaReceiptNumber.slice(0, 32) : undefined;
    const transactionDate = items.TransactionDate === undefined ? undefined : String(items.TransactionDate);

    await reconcileMpesaPayment(uid, transactionId, {
      amount: Number.isFinite(amount) ? amount : undefined,
      phone,
      receipt,
      transactionDate,
    });
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Callback processed." });
  } catch (error) {
    // Daraja callbacks are notifications, not signed proof. The per-request
    // callback capability and a live STK Query confirmation gate all credits.
    console.error("[M-Pesa callback reconciliation]", error);
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Callback received for reconciliation." });
  }
}
