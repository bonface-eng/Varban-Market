import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { createWalletJournalInTransaction } from "@/app/lib/server/wallet-ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const TX_HASH = /^[a-fA-F0-9]{64}$/;

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const uid = String(body?.uid || "");
    const transactionId = String(body?.transactionId || "");
    const txHash = String(body?.transactionHash || "").trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !/^[A-Za-z0-9_-]{1,128}$/.test(transactionId) || !TX_HASH.test(txHash) || body?.confirmOnChain !== true) {
      return NextResponse.json({ error: "A valid withdrawal reference, 64-character TRON transaction hash and on-chain verification confirmation are required." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const userRef = db.doc(`users/${uid}`);
    const paymentRef = userRef.collection("transactions").doc(transactionId);
    const hashRef = db.doc(`cryptoPayoutTxHashes/${txHash.toLowerCase()}`);
    const now = Date.now();
    await db.runTransaction(async tx => {
      const [paymentSnap, userSnap, hashSnap] = await Promise.all([tx.get(paymentRef), tx.get(userRef), tx.get(hashRef)]);
      if (!paymentSnap.exists || !userSnap.exists) throw new Error("WITHDRAWAL_NOT_FOUND");
      if (hashSnap.exists) throw new Error("TRANSACTION_HASH_ALREADY_USED");
      const payment = paymentSnap.data() || {};
      if (payment.type !== "Crypto Withdrawal" || payment.method !== "USDT_TRC20" || payment.status !== "Approved" || payment.payoutState !== "APPROVED_AWAITING_DISPATCH") {
        throw new Error("WITHDRAWAL_NOT_READY");
      }
      if (String(userSnap.data()?.status?.verificationStatus || "") !== "Verified") throw new Error("KYC_REQUIRED");
      if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(String(payment.payoutAddress || ""))) throw new Error("ADDRESS_INVALID");
      const amount = Number(payment.amount);
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("AMOUNT_INVALID");
      tx.create(hashRef, { uid, transactionId, network: "TRON_TRC20", createdAt: now, recordedBy: admin.uid });
      tx.update(paymentRef, {
        status: "Paid", payoutState: "SETTLED", transactionHash: txHash,
        settledAt: now, settledBy: admin.uid, settledByEmail: admin.email, updatedAt: now,
      });
      if (userSnap.data()?.withdrawalPendingId === transactionId) tx.update(userRef, { withdrawalPendingId: null });
      createWalletJournalInTransaction(tx, {
        uid, transactionId, event: "WITHDRAWAL_SETTLED", amount,
        source: "ADMIN_CONFIRMED_USDT_TRC20_TRANSFER", createdAt: now,
        metadata: { network: "TRON_TRC20", transactionHash: txHash, address: payment.payoutAddress },
        lines: [
          { account: "withdrawal_payable", debitCents: Math.round(amount * 100), creditCents: 0 },
          { account: "provider_clearing", debitCents: 0, creditCents: Math.round(amount * 100) },
        ],
      });
      tx.create(db.collection("adminLogs").doc(), {
        category: "payout", timestamp: new Date(now), adminEmail: admin.email, adminUid: admin.uid,
        actionType: "CRYPTO_WITHDRAWAL_SETTLED", targetUser: uid,
        details: { transactionId, amount, network: "TRON_TRC20", transactionHash: txHash }, status: "success",
      });
    });
    return NextResponse.json({ ok: true, status: "Paid", transactionHash: txHash });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "WITHDRAWAL_NOT_FOUND") return NextResponse.json({ error: "Withdrawal not found." }, { status: 404 });
    if (error instanceof Error && error.message === "TRANSACTION_HASH_ALREADY_USED") return NextResponse.json({ error: "This TRON transaction hash has already been used for another payout." }, { status: 409 });
    if (error instanceof Error && error.message === "WITHDRAWAL_NOT_READY") return NextResponse.json({ error: "This crypto withdrawal must be approved before settlement." }, { status: 409 });
    if (error instanceof Error && error.message === "KYC_REQUIRED") return NextResponse.json({ error: "Complete account verification before settling this withdrawal." }, { status: 403 });
    if (error instanceof Error && error.message === "ADDRESS_INVALID") return NextResponse.json({ error: "The saved TRON destination address is invalid." }, { status: 409 });
    if (error instanceof Error && error.message === "AMOUNT_INVALID") return NextResponse.json({ error: "The reserved withdrawal amount is invalid." }, { status: 422 });
    console.error("[Crypto withdrawal settlement]", error);
    return NextResponse.json({ error: "Crypto withdrawal settlement failed. The request remains reserved for reconciliation." }, { status: 503 });
  }
}
