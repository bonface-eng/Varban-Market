import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyUser } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { createWalletJournalInTransaction } from "@/app/lib/server/wallet-ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIN_WITHDRAWAL_USD = 10;
const MAX_WITHDRAWAL_USD = 5000;
const TRON_ADDRESS = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    const amountUsd = Number(body?.amountUsd);
    const address = String(body?.address || "").trim();
    if (!Number.isFinite(amountUsd) || Math.round(amountUsd * 100) / 100 !== amountUsd || amountUsd < MIN_WITHDRAWAL_USD || amountUsd > MAX_WITHDRAWAL_USD) {
      return NextResponse.json({ error: "Enter a withdrawal amount from USD 10 to USD 5,000, with up to two decimal places." }, { status: 400 });
    }
    if (!TRON_ADDRESS.test(address)) return NextResponse.json({ error: "Enter a valid TRON wallet address beginning with T." }, { status: 400 });

    const db = getAdminFirestore();
    const userRef = db.doc(`users/${user.uid}`);
    const transactionId = randomUUID();
    const paymentRef = userRef.collection("transactions").doc(transactionId);
    const now = Date.now();
    const settlementDueAt = now + 15 * 60 * 1000;

    await db.runTransaction(async tx => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) throw new Error("ACCOUNT_NOT_FOUND");
      const profile = userSnap.data() || {};
      const balance = Number(profile.balance || 0);
      if (!Number.isFinite(balance) || balance < amountUsd) throw new Error("INSUFFICIENT_FUNDS");
      if (profile.withdrawalPendingId) throw new Error("WITHDRAWAL_ALREADY_PENDING");
      tx.update(userRef, {
        balance: Math.round((balance - amountUsd) * 100) / 100,
        withdrawalPendingId: transactionId,
        balanceUpdatedAt: now,
      });
      tx.create(paymentRef, {
        id: transactionId, type: "Crypto Withdrawal", method: "USDT_TRC20",
        provider: "MANUAL_TRON_SETTLEMENT", status: "Pending Verification",
        payoutState: "AWAITING_ADMIN_APPROVAL", currency: "USD", amount: amountUsd,
        payoutCurrency: "USDT", payoutNetwork: "TRON_TRC20",
        payoutAddress: address, settlementDueAt, dispatchDueAt: settlementDueAt,
        settlementTargetMinutes: 15, isDemo: false, mode: "REAL",
        ref: `VBC-${transactionId.slice(0, 10).toUpperCase()}`,
        timestamp: now, createdAt: now, updatedAt: now,
      });
      createWalletJournalInTransaction(tx, {
        uid: user.uid, transactionId, event: "WITHDRAWAL_RESERVED", amount: amountUsd,
        source: "USDT_TRC20_WITHDRAWAL_REQUEST", createdAt: now,
        metadata: { network: "TRON_TRC20", address, settlementDueAt },
        lines: [
          { account: "customer_wallet_liability", debitCents: Math.round(amountUsd * 100), creditCents: 0 },
          { account: "withdrawal_payable", debitCents: 0, creditCents: Math.round(amountUsd * 100) },
        ],
      });
    });

    return NextResponse.json({
      ok: true, withdrawalId: transactionId, reference: `VBC-${transactionId.slice(0, 10).toUpperCase()}`,
      amountUsd, network: "USDT · TRC20", status: "Pending Verification",
      settlementTargetMinutes: 15, settlementDueAt,
      message: "Your withdrawal request has been received. It is queued for settlement within 15 minutes, subject to account verification and network processing.",
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND") return NextResponse.json({ error: "Your wallet profile is not ready." }, { status: 404 });
    if (error instanceof Error && error.message === "INSUFFICIENT_FUNDS") return NextResponse.json({ error: "Your available USD balance is not sufficient." }, { status: 400 });
    if (error instanceof Error && error.message === "WITHDRAWAL_ALREADY_PENDING") return NextResponse.json({ error: "You already have a withdrawal awaiting settlement." }, { status: 409 });
    console.error("[Crypto withdrawal request]", error);
    return NextResponse.json({ error: "We could not submit your crypto withdrawal. No transfer was sent." }, { status: 503 });
  }
}
