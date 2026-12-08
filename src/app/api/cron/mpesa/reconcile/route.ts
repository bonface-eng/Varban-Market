import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { reconcileMpesaPayment } from "@/app/lib/server/mpesa-settlement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const STALE_AFTER_MS = 60 * 1000;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getAdminFirestore();
  const cutoff = Date.now() - STALE_AFTER_MS;
  const snapshot = await db.collectionGroup("transactions")
    .where("method", "==", "MPESA")
    .where("status", "in", ["Initiating", "Pending", "InitiationUnknown"])
    .orderBy("createdAt", "asc")
    .limit(100).get();
  let checked = 0, confirmed = 0, failed = 0, pending = 0, skipped = 0;
  for (const doc of snapshot.docs) {
    const payment = doc.data();
    const createdAt = Number(payment.createdAt || payment.timestamp || 0);
    if (!createdAt || createdAt > cutoff || !payment.checkoutRequestId) { skipped++; continue; }
    const segments = doc.ref.path.split("/");
    if (segments.length !== 4 || segments[0] !== "users" || segments[2] !== "transactions") { skipped++; continue; }
    try {
      const result = await reconcileMpesaPayment(segments[1], doc.id);
      checked++;
      if (result.status === "Confirmed") confirmed++;
      else if (result.status === "Failed" || result.status === "Cancelled") failed++;
      else pending++;
    } catch (error) {
      console.error("[M-Pesa scheduled reconciliation]", doc.id, error);
      pending++;
    }
  }
  return NextResponse.json({ ok: true, checked, confirmed, failed, pending, skipped }, { headers: { "Cache-Control": "no-store" } });
}
