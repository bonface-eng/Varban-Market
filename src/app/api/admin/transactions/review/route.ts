import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminDocument, commitAdminLedgerAction } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => ({}));
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const transactionId = typeof body.transactionId === "string" ? body.transactionId.trim() : "";
    const action = body.action;
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(userId) || !/^[A-Za-z0-9_-]{1,128}$/.test(transactionId) || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "A valid transaction and review action are required." }, { status: 400 });
    }

    const transactionPath = `users/${userId}/transactions/${transactionId}`;
    const transaction = await getAdminDocument(transactionPath);
    if (!transaction) return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    if (transaction.status !== "Pending Verification") {
      return NextResponse.json({ error: "Only pending transactions can be reviewed." }, { status: 409 });
    }
    const type = String(transaction.type || "");
    const isDeposit = type === "Crypto Deposit" || type === "Deposit";
    const isWithdrawal = type === "Withdrawal" || type === "Crypto Withdrawal";
    if (!isDeposit && !isWithdrawal) {
      return NextResponse.json({ error: "This transaction type is not supported by the admin review service." }, { status: 422 });
    }
    const amount = Number(transaction.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Transaction amount is invalid; no ledger change was made." }, { status: 422 });
    }
    if (isDeposit && action === "approve" && type === "Deposit") {
      const providerVerified = transaction.method === "MPESA" &&
        transaction.provider === "SAFARICOM_DARAJA" &&
        transaction.providerState === "SUCCESS" && String(transaction.providerResultCode) === "0" &&
        typeof transaction.checkoutRequestId === "string" && transaction.checkoutRequestId.length > 0 &&
        typeof transaction.receiptNumber === "string" && /^[A-Z0-9]{8,32}$/.test(transaction.receiptNumber) &&
        Number.isSafeInteger(Number(transaction.amountKes)) && Number(transaction.amountKes) > 0;
      if (!providerVerified) return NextResponse.json({ error: "M-Pesa approval requires a successful Safaricom STK Query, result code 0, receipt number, checkout request ID and positive KES amount. Reconcile with Daraja first." }, { status: 422 });
      const expectedUsd = Number(transaction.amountKes) / Number(transaction.exchangeRateKesPerUsd || 0);
      if (!Number.isFinite(expectedUsd) || expectedUsd <= 0 || Math.abs(expectedUsd - amount) > 0.02) return NextResponse.json({ error: "M-Pesa receipt amount does not reconcile to the recorded USD amount. No balance was changed." }, { status: 409 });
    }
    let verifiedDepositAmount: number | null = null;
    if (type === "Crypto Deposit") {
      const expectedAddress = "TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt";
      const expectedContract = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";
      const amountUsdt = Number(transaction.amountUsdt);
      if (
        transaction.network !== "TRC20" ||
        transaction.blockchain !== "TRON" ||
        transaction.asset !== "USDT" ||
        transaction.destinationAddress !== expectedAddress ||
        transaction.tokenContract !== expectedContract ||
        !/^[a-f0-9]{64}$/i.test(String(transaction.txHash || "")) ||
        !Number.isFinite(amountUsdt) || amountUsdt <= 0 ||
        Math.abs(amount - amountUsdt) > 0.000001
      ) {
        return NextResponse.json({ error: "This USDT deposit is missing required TRC20 destination, token-contract, transaction-ID or amount metadata." }, { status: 422 });
      }
      const hashKey = createHash("sha256").update("TRON:TRC20:USDT:" + String(transaction.txHash).toLowerCase()).digest("hex");
      const claim = await getAdminDocument("cryptoDepositClaims/" + hashKey);
      if (
        !claim ||
        claim.uid !== userId ||
        claim.transactionId !== transactionId ||
        claim.txHash !== String(transaction.txHash).toLowerCase() ||
        claim.network !== "TRC20" ||
        claim.blockchain !== "TRON" ||
        claim.asset !== "USDT" ||
        claim.destinationAddress !== expectedAddress ||
        claim.tokenContract !== expectedContract ||
        Number(claim.amountUsdt) !== amountUsdt ||
        claim.status !== "PENDING_VERIFICATION"
      ) {
        return NextResponse.json({ error: "The unique on-chain transaction claim is missing, mismatched or already reviewed." }, { status: 409 });
      }
      if (action === "approve") {
        const verifiedAmountUsdt = Number(body.verifiedAmountUsdt);
        if (
          body.confirmedOnChain !== true ||
          !Number.isFinite(verifiedAmountUsdt) ||
          verifiedAmountUsdt <= 0 ||
          verifiedAmountUsdt !== amountUsdt
        ) {
          return NextResponse.json({ error: "Enter the actual USDT amount shown on TronScan and confirm the successful transfer, official token contract, destination wallet and required confirmations. The verified amount must match the submitted amount." }, { status: 400 });
        }
        verifiedDepositAmount = verifiedAmountUsdt;
      }
    }

    const markerId = createHash("sha256").update(transactionPath).digest("hex");
    if (await getAdminDocument("adminLedgerActions/" + markerId)) {
      return NextResponse.json({ error: "This transaction has already received an administrative decision." }, { status: 409 });
    }

    const nextStatus = action === "approve" ? (isDeposit ? "Confirmed" : "Approved") : "Rejected";
    const amountDelta = action === "reject" && isWithdrawal ? amount : action === "approve" && isDeposit ? (verifiedDepositAmount ?? amount) : 0;
    const actionType = isDeposit
      ? action === "approve" ? "CRYPTO_DEPOSIT_APPROVED" : "CRYPTO_DEPOSIT_REJECTED"
      : action === "approve" ? "WITHDRAWAL_APPROVED" : "WITHDRAWAL_REJECTED_REFUNDED";

    await commitAdminLedgerAction({
      transactionPath,
      userId,
      transactionId,
      status: nextStatus,
      actionType,
      adminEmail: admin.email,
      amountDelta,
    });
    return NextResponse.json({ success: true, status: nextStatus });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin transaction review]", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ledger review failed." }, { status: 503 });
  }
}
