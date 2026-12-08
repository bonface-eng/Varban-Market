import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { hashB2CToken } from "@/app/lib/server/mpesa-b2c";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token") || "";
    if (token.length < 32) return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid callback." }, { status: 401 });
    const payload = await req.json().catch(() => ({}));
    const db = getAdminFirestore();
    const tokenRef = db.doc(`mpesaB2CCallbackTokens/${hashB2CToken(token)}`);
    const tokenSnap = await tokenRef.get();
    if (!tokenSnap.exists) return NextResponse.json({ ResultCode: 1, ResultDesc: "Unknown callback." }, { status: 404 });
    const { uid, transactionId } = tokenSnap.data() || {};
    if (!uid || !transactionId) return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid callback mapping." }, { status: 400 });
    const paymentRef = db.doc(`users/${uid}/transactions/${transactionId}`);
    await db.runTransaction(async tx => {
      const snap = await tx.get(paymentRef);
      if (!snap.exists || ["Paid", "Rejected", "Payout Failed - Refunded"].includes(String(snap.data()?.status || "")) || ["SUCCESS", "REFUNDED"].includes(String(snap.data()?.payoutState || ""))) return;
      tx.update(paymentRef, {
        payoutState: "TIMEOUT_REQUIRES_RECONCILIATION",
        timeoutCallbackReceivedAt: Date.now(),
        timeoutPayload: payload && typeof payload === "object" ? JSON.stringify(payload).slice(0, 2000) : "",
        updatedAt: Date.now(),
      });
    });
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Timeout received for reconciliation." });
  } catch (error) {
    console.error("[M-Pesa B2C timeout]", error);
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Timeout could not be recorded." }, { status: 503 });
  }
}
