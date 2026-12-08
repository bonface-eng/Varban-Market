import { randomBytes, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { getMpesaConfig, normalizeKenyanPhone } from "@/app/lib/server/mpesa";
import { autoDispatchWithdrawal } from "@/app/lib/server/automatic-withdrawals";
import { createWalletJournalInTransaction } from "@/app/lib/server/wallet-ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const config = getMpesaConfig();
    const amount = Number(req.nextUrl.searchParams.get("amountUsd"));
    if (!Number.isFinite(amount) || Math.round(amount * 100) / 100 !== amount || amount < 1 || amount > 5000) {
      return NextResponse.json({ error: "Enter a withdrawal amount from USD 1 to USD 5,000, with up to two decimal places." }, { status: 400 });
    }
    const payoutAmountKes = Math.round(amount * config.kesPerUsd);
    if (!Number.isSafeInteger(payoutAmountKes) || payoutAmountKes < config.minAmountKes || payoutAmountKes > config.maxAmountKes) {
      return NextResponse.json({ error: "This withdrawal is outside the configured M-Pesa payout limits." }, { status: 400 });
    }
    return NextResponse.json({ amountUsd: amount, payoutAmountKes, exchangeRateKesPerUsd: config.kesPerUsd, feeUsd: 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Withdrawal quote]", error);
    return NextResponse.json({ error: "A withdrawal quote is not available right now." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const config = getMpesaConfig();
    const body = await req.json().catch(() => null);
    const amount = Number(body?.amountUsd);
    if (!Number.isFinite(amount) || Math.round(amount * 100) / 100 !== amount || amount < 1 || amount > 5000) {
      return NextResponse.json({ error: "Enter a withdrawal amount from USD 1 to USD 5,000, with up to two decimal places." }, { status: 400 });
    }
    const expectedRate = Number(body?.expectedRateKesPerUsd);
    if (!Number.isFinite(expectedRate) || expectedRate !== config.kesPerUsd) return NextResponse.json({ error: "The exchange rate has changed. Preview the payout again before confirming." }, { status: 409 });
    const rate = config.kesPerUsd;
    const payoutAmountKes = Math.round(amount * rate);
    if (!Number.isSafeInteger(payoutAmountKes) || payoutAmountKes < config.minAmountKes || payoutAmountKes > config.maxAmountKes) {
      return NextResponse.json({ error: "This withdrawal is outside the configured M-Pesa payout limits." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const userRef = db.doc(`users/${user.uid}`);
    const transactionId = randomUUID();
    const paymentRef = userRef.collection("transactions").doc(transactionId);
    const now = Date.now();
    await db.runTransaction(async tx => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) throw new Error("ACCOUNT_NOT_FOUND");
      const profile = userSnap.data() || {};
      const officialPhone = normalizeKenyanPhone(profile.profile?.phone || profile.phoneNumber || profile.profile?.phoneNumber);
      const balance = Number(profile.balance || 0);
      if (!Number.isFinite(balance) || balance < amount) throw new Error("INSUFFICIENT_FUNDS");
      if (profile.withdrawalPendingId) throw new Error("WITHDRAWAL_ALREADY_PENDING");
      tx.update(userRef, {
        balance: Math.round((balance - amount) * 100) / 100,
        withdrawalPendingId: transactionId,
      });
      tx.create(paymentRef, {
        id: transactionId, type: "Withdrawal", method: "MPESA_B2C",
        provider: "SAFARICOM_DARAJA_B2C", status: "Pending Verification",
        payoutState: "AWAITING_ADMIN_APPROVAL", dispatchDueAt: now, currency: "USD", amount,
        payoutCurrency: "KES", payoutAmountKes, payoutPhone: officialPhone,
        exchangeRateKesPerUsd: rate, exchangeRateLockedAt: now,
        feeUsd: 0, isDemo: false, mode: "REAL",
        ref: `VBW-${transactionId.slice(0, 10).toUpperCase()}`,
        timestamp: now, createdAt: now, updatedAt: now,
      });
      createWalletJournalInTransaction(tx, {
        uid: user.uid, transactionId, event: "WITHDRAWAL_RESERVED", amount,
        source: "MPESA_B2C_WITHDRAWAL_REQUEST", createdAt: now,
        metadata: { provider: "SAFARICOM_DARAJA_B2C", payoutAmountKes, exchangeRateKesPerUsd: rate },
        lines: [
          { account: "customer_wallet_liability", debitCents: Math.round(amount * 100), creditCents: 0 },
          { account: "withdrawal_payable", debitCents: 0, creditCents: Math.round(amount * 100) },
        ],
      });
    });
    const dispatch = await autoDispatchWithdrawal(user.uid, transactionId);
    return NextResponse.json({
      ok: true, withdrawalId: transactionId, amountUsd: amount, payoutAmountKes,
      exchangeRateKesPerUsd: rate,
      status: dispatch.ok ? "Payout Processing" : dispatch.status === "HELD_FOR_KYC" ? "Pending Verification" : "Pending Automatic Dispatch",
      message: dispatch.ok ? "Your withdrawal has been submitted to Safaricom for processing." : ("message" in dispatch ? dispatch.message : "Your withdrawal is awaiting automatic processing."),
    }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "INSUFFICIENT_FUNDS") return NextResponse.json({ error: "Your available USD balance is not sufficient." }, { status: 400 });
    if (error instanceof Error && error.message === "WITHDRAWAL_ALREADY_PENDING") return NextResponse.json({ error: "You already have a withdrawal awaiting review." }, { status: 409 });
    if (error instanceof Error && error.message.startsWith("Enter a valid Kenyan")) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND") return NextResponse.json({ error: "Your wallet profile is not ready." }, { status: 404 });
    console.error("[Withdrawal request]", error);
    return NextResponse.json({ error: "We could not submit your withdrawal. No funds were sent." }, { status: 503 });
  }
}
