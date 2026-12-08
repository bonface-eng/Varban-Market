import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { getMpesaConfig } from "@/app/lib/server/mpesa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type C2BPayload = Record<string, unknown>;

function textField(payload: C2BPayload, key: string, max = 120): string {
  const value = payload[key];
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim().slice(0, max)
    : "";
}

export async function POST(req: NextRequest) {
  try {
    // C2B confirmation callbacks are not cryptographically signed by Daraja.
    // Persist them as untrusted evidence; never credit a wallet from this body.
    const payload = await req.json().catch(() => null) as C2BPayload | null;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid confirmation payload." }, { status: 400 });
    }

    const config = getMpesaConfig();
    const transactionId = textField(payload, "TransID", 32);
    const shortcode = textField(payload, "BusinessShortCode", 12);
    const amountRaw = textField(payload, "TransAmount", 32);
    const amount = Number(amountRaw);
    const transactionTime = textField(payload, "TransTime", 20);
    const billReference = textField(payload, "BillRefNumber", 64);
    const phone = textField(payload, "MSISDN", 24);

    if (!/^[A-Z0-9]{6,16}$/i.test(transactionId) ||
        shortcode !== config.shortcode ||
        !Number.isFinite(amount) || amount <= 0 || amount > 10_000_000 ||
        !/^\d{14}$/.test(transactionTime)) {
      return NextResponse.json({ ResultCode: 1, ResultDesc: "Invalid confirmation details." }, { status: 400 });
    }

    const db = getAdminFirestore();
    const receiptRef = db.doc(`mpesaC2BReceipts/${transactionId}`);
    await db.runTransaction(async tx => {
      const existing = await tx.get(receiptRef);
      if (existing.exists) return;
      tx.create(receiptRef, {
        provider: "SAFARICOM_DARAJA_C2B",
        transactionId,
        businessShortCode: shortcode,
        amountKes: amount,
        transactionTime,
        billReference,
        msisdn: phone,
        firstName: textField(payload, "FirstName", 80),
        middleName: textField(payload, "MiddleName", 80),
        lastName: textField(payload, "LastName", 80),
        status: "RECEIVED_UNVERIFIED",
        verificationStatus: "REQUIRES_PROVIDER_RECONCILIATION",
        walletCredited: false,
        receivedAt: Date.now(),
        source: "C2B_CONFIRMATION_CALLBACK",
      });
    });

    return NextResponse.json({ ResultCode: 0, ResultDesc: "Confirmation received." });
  } catch (error) {
    console.error("[M-Pesa C2B confirmation]", error);
    return NextResponse.json({ ResultCode: 1, ResultDesc: "Confirmation could not be recorded." }, { status: 503 });
  }
}
