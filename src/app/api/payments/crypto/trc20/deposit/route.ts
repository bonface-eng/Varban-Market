import { randomUUID, createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEPOSIT_ADDRESS = "TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt";
const TRON_USDT_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";
const TXID_PATTERN = /^[a-fA-F0-9]{64}$/;

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    const txHash = String(body?.txHash || "").trim();
    const amountRaw = String(body?.amountUsdt ?? "").trim();
    if (!TXID_PATTERN.test(txHash)) {
      return NextResponse.json({ error: "Enter a valid 64-character TRON transaction ID." }, { status: 400 });
    }
    if (!/^\d{1,7}(?:\.\d{1,6})?$/.test(amountRaw)) {
      return NextResponse.json({ error: "Enter a valid USDT amount with up to 6 decimal places." }, { status: 400 });
    }
    const amountUsdt = Number(amountRaw);
    if (!Number.isFinite(amountUsdt) || amountUsdt < 0.01 || amountUsdt > 1_000_000) {
      return NextResponse.json({ error: "USDT deposit must be between 0.01 and 1,000,000." }, { status: 400 });
    }

    const db = getAdminFirestore();
    const userRef = db.doc(`users/${user.uid}`);
    const transactionId = randomUUID();
    const transactionRef = userRef.collection("transactions").doc(transactionId);
    const normalizedHash = txHash.toLowerCase();
    const hashKey = createHash("sha256").update("TRON:TRC20:USDT:" + normalizedHash).digest("hex");
    const claimRef = db.doc(`cryptoDepositClaims/${hashKey}`);
    const now = Date.now();

    await db.runTransaction(async tx => {
      const [userSnap, claimSnap] = await Promise.all([tx.get(userRef), tx.get(claimRef)]);
      if (!userSnap.exists) throw new Error("ACCOUNT_NOT_FOUND");
      if (claimSnap.exists) throw new Error("TXID_ALREADY_SUBMITTED");
      tx.create(claimRef, {
        uid: user.uid,
        transactionId,
        txHash: normalizedHash,
        network: "TRC20",
        blockchain: "TRON",
        asset: "USDT",
        destinationAddress: DEPOSIT_ADDRESS,
        tokenContract: TRON_USDT_CONTRACT,
        amountUsdt,
        status: "PENDING_VERIFICATION",
        createdAt: now,
      });
      tx.create(transactionRef, {
        id: transactionId,
        type: "Crypto Deposit",
        method: "CRYPTO",
        provider: "TRON_TRONSCAN_MANUAL_REVIEW",
        status: "Pending Verification",
        mode: "REAL",
        isDemo: false,
        currency: "USD",
        amount: amountUsdt,
        amountUsdt,
        asset: "USDT",
        network: "TRC20",
        blockchain: "TRON",
        txHash: normalizedHash,
        destinationAddress: DEPOSIT_ADDRESS,
        tokenContract: TRON_USDT_CONTRACT,
        exchangeRateUsd: 1,
        ref: transactionId,
        timestamp: now,
        createdAt: now,
        updatedAt: now,
      });
    });

    return NextResponse.json({
      ok: true,
      transactionId,
      status: "Pending Verification",
      amountUsdt,
      estimatedUsd: amountUsdt,
      message: "Transaction submitted for manual on-chain verification. No balance has been credited.",
    }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ACCOUNT_NOT_FOUND") return NextResponse.json({ error: "Your wallet profile could not be found." }, { status: 404 });
    if (error instanceof Error && error.message === "TXID_ALREADY_SUBMITTED") return NextResponse.json({ error: "This blockchain transaction ID has already been submitted and cannot be credited twice." }, { status: 409 });
    console.error("[USDT TRC20 deposit submission]", error);
    return NextResponse.json({ error: "Could not submit this transaction for verification. Please try again later." }, { status: 503 });
  }
}
