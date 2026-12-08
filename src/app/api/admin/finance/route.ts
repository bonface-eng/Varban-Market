import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUCCESS = new Set(["confirmed", "successful", "completed", "paid", "payout completed"]);
const FAILED = new Set(["rejected", "failed", "refunded", "payout failed", "cancelled", "canceled", "payout setup failed"]);
const DISPUTED = new Set(["disputed", "under dispute", "chargeback", "dispute opened", "dispute review"]);
const asMillis = (value: any) => typeof value?.toMillis === "function" ? value.toMillis() : typeof value === "number" ? value : Date.parse(String(value || "")) || 0;

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    // Metrics are computed from the full transaction collection group; only the latest 250 are returned for the live table.
    const [allTransactions, disputeDocs] = await Promise.all([
      db.collectionGroup("transactions").orderBy("timestamp", "desc").get(),
      db.collection("disputes").orderBy("createdAt", "desc").limit(100).get().catch(() => null),
    ]);
    // Build ledger metrics without reading every customer profile. Profile lookups are
    // limited to the small set of users actually displayed in the overview.
    const rows = allTransactions.docs.map(doc => {
      const data = doc.data() || {};
      const uid = doc.ref.parent.parent?.id || "";
      const status = String(data.status || "Unknown");
      const type = String(data.type || "Transaction");
      const method = String(data.method || data.provider || data.asset || "Other");
      const normalizedStatus = status.toLowerCase();
      return {
        id: doc.id, userId: uid, userName: "",
        email: "", type, method,
        provider: String(data.provider || ""), asset: String(data.asset || ""),
        amountUsd: Number(data.amount || 0), amountKes: Number(data.amountKes || data.payoutAmountKes || 0),
        status, timestamp: asMillis(data.timestamp || data.createdAt || data.completedAt),
        reference: String(data.receiptNumber || data.ref || data.checkoutRequestId || doc.id),
        receiptNumber: String(data.receiptNumber || ""),
        phoneLast4: String(data.phoneNumber || data.payoutPhone || "").slice(-4),
        checkoutRequestId: String(data.checkoutRequestId || ""),
        merchantRequestId: String(data.merchantRequestId || ""),
        promptSentAt: asMillis(data.promptSentAt),
        promptAttemptedAt: asMillis(data.promptAttemptedAt),
        providerState: String(data.providerState || data.payoutState || ""),
        isPending: !SUCCESS.has(normalizedStatus) && !FAILED.has(normalizedStatus) && !DISPUTED.has(normalizedStatus),
        isDisputed: DISPUTED.has(normalizedStatus) || Boolean(data.disputeId || data.disputeStatus),
        rawDisputeStatus: String(data.disputeStatus || ""),
      };
    }).sort((a, b) => b.timestamp - a.timestamp);

    const deposits = rows.filter(row => row.type.toLowerCase().includes("deposit"));
    const withdrawals = rows.filter(row => row.type.toLowerCase().includes("withdrawal"));
    const successfulDeposits = deposits.filter(row => SUCCESS.has(row.status.toLowerCase()));
    const successfulWithdrawals = withdrawals.filter(row => SUCCESS.has(row.status.toLowerCase()));
    const channelMap = new Map<string, { channel: string; count: number; amountUsd: number; amountKes: number }>();
    for (const row of successfulDeposits) {
      const channel = row.method || "Other";
      const current = channelMap.get(channel) || { channel, count: 0, amountUsd: 0, amountKes: 0 };
      current.count += 1; current.amountUsd += row.amountUsd; current.amountKes += row.amountKes;
      channelMap.set(channel, current);
    }
    const externalDisputes = (disputeDocs?.docs || []).map(doc => {
      const data = doc.data() || {};
      return {
        id: doc.id, userId: String(data.userId || data.uid || ""),
        userName: String(data.userName || ""), type: String(data.type || "Dispute"),
        amountUsd: Number(data.amount || data.amountUsd || 0), status: String(data.status || "Open"),
        timestamp: asMillis(data.createdAt || data.timestamp),
        reference: String(data.transactionId || data.reference || doc.id),
        reason: String(data.reason || data.description || ""),
      };
    });
    const transactionDisputes = rows.filter(row => row.isDisputed).map(row => ({
      id: row.id, userId: row.userId, userName: row.userName, type: row.type,
      amountUsd: row.amountUsd, status: row.rawDisputeStatus || row.status,
      timestamp: row.timestamp, reference: row.reference, reason: "Flagged on transaction record",
    }));
    const disputes = [...externalDisputes, ...transactionDisputes].sort((a, b) => b.timestamp - a.timestamp);
    const latestRaw = rows.slice(0, 250);
    const pendingRaw = rows.filter(row => row.isPending).slice(0, 250);
    const mpesaBacklog = rows.filter(row => row.type.toLowerCase().includes("deposit") && row.method.toUpperCase() === "MPESA" && row.provider === "SAFARICOM_DARAJA" && row.status === "Pending" && !row.checkoutRequestId && !row.merchantRequestId && !row.promptSentAt);
    const latestDepositRaw = successfulDeposits[0] || null;
    const latestWithdrawalRaw = successfulWithdrawals[0] || null;
    const displayUids = [...new Set([
      ...latestRaw.map(row => row.userId),
      latestDepositRaw?.userId || "",
      latestWithdrawalRaw?.userId || "",
    ].filter(Boolean))];
    const userRefs = displayUids.map(uid => db.doc(`users/${uid}`));
    const userSnaps = userRefs.length ? await db.getAll(...userRefs) : [];
    const users = new Map(userSnaps.map(snap => {
      const data = snap.data() || {};
      return [snap.id, {
        name: String(data.profile?.fullName || [data.profile?.firstName, data.profile?.lastName].filter(Boolean).join(" ") || data.fullName || ""),
        email: String(data.profile?.email || ""),
      }] as const;
    }));
    const withUser = (row: typeof rows[number] | null) => row ? ({
      ...row, userName: users.get(row.userId)?.name || "", email: users.get(row.userId)?.email || "",
    }) : null;
    const latest = latestRaw.map(row => withUser(row)!);
    const pending = pendingRaw.map(row => withUser(row)!);
    const latestDeposit = withUser(latestDepositRaw);
    const latestWithdrawal = withUser(latestWithdrawalRaw);

    return NextResponse.json({
      generatedAt: Date.now(),
      transactionCount: rows.length,
      totals: {
        depositsUsd: successfulDeposits.reduce((sum, row) => sum + row.amountUsd, 0),
        withdrawalsUsd: successfulWithdrawals.reduce((sum, row) => sum + row.amountUsd, 0),
        pendingCount: pending.length,
        disputeCount: disputes.length,
        successfulDepositCount: successfulDeposits.length,
        successfulWithdrawalCount: successfulWithdrawals.length,
      },
      channels: [...channelMap.values()].sort((a, b) => b.amountUsd - a.amountUsd),
      latestDeposit, latestWithdrawal, latest, pending, disputes, mpesaBacklog,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin finance overview]", error);
    return NextResponse.json({ error: "The finance overview could not be loaded." }, { status: 503 });
  }
}
