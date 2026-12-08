import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { hashB2CToken } from "@/app/lib/server/mpesa-b2c";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const asText = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value).slice(0, 180) : "";
function parameter(result: any, name: string) {
  const items = result?.ResultParameters?.ResultParameter;
  if (!Array.isArray(items)) return "";
  const item = items.find((entry: any) => String(entry?.Key || "") === name);
  return asText(item?.Value);
}

export async function POST(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token") || "";
    if (token.length < 32) return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid callback." }, { status: 401 });
    const payload = await req.json().catch(() => null);
    const result = payload?.Result;
    const originatorId = asText(result?.OriginatorConversationID);
    const conversationId = asText(result?.ConversationID);
    const resultCode = asText(result?.ResultCode);
    if (!result || !originatorId || !conversationId || !resultCode) {
      return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid result payload." }, { status: 400 });
    }

    const db = getAdminFirestore();
    const tokenRef = db.doc(`mpesaB2CCallbackTokens/${hashB2CToken(token)}`);
    const tokenSnap = await tokenRef.get();
    if (!tokenSnap.exists) return NextResponse.json({ ResultCode: 1, ResultDesc: "Unknown callback." }, { status: 404 });
    const { uid, transactionId } = tokenSnap.data() || {};
    if (!uid || !transactionId) return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid callback mapping." }, { status: 400 });
    const paymentRef = db.doc(`users/${uid}/transactions/${transactionId}`);
    const receipt = parameter(result, "TransactionReceipt");
    const amountRaw = parameter(result, "TransactionAmount");
    const recipient = parameter(result, "ReceiverPartyPublicName");
    const phoneRaw = parameter(result, "PhoneNumber");
    const recipientPhone = (phoneRaw + " " + recipient).match(/254[17]\d{8}/)?.[0] || "";
    const completedAt = parameter(result, "TransactionCompletedDateTime");
    const now = Date.now();

    await db.runTransaction(async tx => {
      const userRef = db.doc(`users/${uid}`);
      const [paymentSnap, callbackSnap, userSnap] = await Promise.all([tx.get(paymentRef), tx.get(tokenRef), tx.get(userRef)]);
      if (!paymentSnap.exists || !callbackSnap.exists || !userSnap.exists) throw new Error("PAYOUT_NOT_FOUND");
      const current = paymentSnap.data() || {};
      if (current.status === "Paid" || current.status === "Rejected" || current.payoutState === "REFUNDED") return;
      if (current.conversationId !== conversationId || current.originatorConversationId !== originatorId) {
        tx.update(paymentRef, { payoutState: "CALLBACK_MISMATCH_REVIEW", callbackReceivedAt: now });
        return;
      }
      const expectedKes = Number(current.payoutAmountKes);
      const reportedKes = Number(amountRaw);
      const expectedPhone = String(current.payoutPhone || "");
      const normalizedReportedPhone = recipientPhone.replace(/\D/g, "");
      const phoneMatches = normalizedReportedPhone === expectedPhone;
      const successPayloadMatches = resultCode === "0" && !!receipt && reportedKes === expectedKes && phoneMatches;
      const failurePayloadReceived = resultCode !== "0";
      tx.update(paymentRef, {
        status: "Payout Reconciliation Required",
        payoutState: successPayloadMatches
          ? "SUCCESS_CALLBACK_REQUIRES_PROVIDER_QUERY"
          : failurePayloadReceived
            ? "FAILURE_CALLBACK_REQUIRES_PROVIDER_QUERY"
            : "CALLBACK_MISMATCH_REVIEW",
        callbackReceipt: receipt || null,
        callbackAmountKes: Number.isFinite(reportedKes) ? reportedKes : null,
        callbackRecipient: recipient || null,
        callbackPhone: normalizedReportedPhone || null,
        callbackCompletedAt: completedAt || null,
        providerResultCode: resultCode,
        providerResultDescription: asText(result?.ResultDesc),
        callbackReceivedAt: now,
        updatedAt: now,
      });
    });
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Result received." });
  } catch (error) {
    console.error("[M-Pesa B2C result]", error);
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Result could not be recorded." }, { status: 503 });
  }
}
