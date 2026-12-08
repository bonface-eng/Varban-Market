import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { autoDispatchWithdrawal } from "@/app/lib/server/automatic-withdrawals";
import { recordFirestoreUsage } from "@/app/lib/server/firestore-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = req.headers.get("authorization") || "";
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const db = getAdminFirestore();
    const now = Date.now();
    const pending = await db.collectionGroup("transactions")
      .where("type", "==", "Withdrawal")
      .where("status", "==", "Pending Verification")
      .where("payoutState", "==", "AWAITING_ADMIN_APPROVAL")
      .orderBy("timestamp", "asc")
      .limit(50)
      .get();
    await recordFirestoreUsage(db, { operation: "withdrawals.auto_dispatch.due_query", reads: pending.size, metadata: { batchSize: pending.size } });
    let dispatched = 0;
    let held = 0;
    let skipped = 0;
    for (const doc of pending.docs) {
      const payment = doc.data() || {};
      const dueAt = Number(payment.dispatchDueAt ?? payment.createdAt ?? payment.timestamp);
      if (payment.type !== "Withdrawal" || payment.status !== "Pending Verification" || !Number.isFinite(dueAt) || dueAt > now) {
        skipped++;
        continue;
      }
      const uid = doc.ref.parent.parent?.id;
      if (!uid) { skipped++; continue; }
      const result = await autoDispatchWithdrawal(uid, doc.id);
      if (result.ok) dispatched++;
      else if (result.status === "HELD_FOR_KYC") held++;
      else skipped++;
    }
    return NextResponse.json({ ok: true, scanned: pending.size, dispatched, heldForKyc: held, skipped });
  } catch (error) {
    console.error("[Automatic withdrawal queue]", error);
    return NextResponse.json({ error: "Automatic withdrawal queue could not be processed." }, { status: 503 });
  }
}
