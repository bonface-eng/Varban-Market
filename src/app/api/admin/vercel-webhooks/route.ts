import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    const snapshot = await db.collection("vercelWebhookEvents")
      .orderBy("receivedAt", "desc")
      .limit(100)
      .get();

    const events = snapshot.docs.map(doc => {
      const value = doc.data();
      return {
        id: doc.id,
        eventId: value.eventId || doc.id,
        eventType: value.eventType || "unknown",
        region: value.region || null,
        createdAt: value.createdAt instanceof Date ? value.createdAt.toISOString() : value.createdAt?.toDate?.().toISOString?.() || null,
        receivedAt: value.receivedAt instanceof Date ? value.receivedAt.toISOString() : value.receivedAt?.toDate?.().toISOString?.() || null,
        payload: value.payload || {},
        deliveryStatus: value.deliveryStatus || "received",
      };
    });

    return NextResponse.json({
      configured: Boolean(process.env.VERCEL_WEBHOOK_SECRET),
      endpoint: "/api/webhooks/vercel",
      events,
      count: events.length,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin Vercel webhooks]", error);
    return NextResponse.json({ error: "Could not load Vercel webhook events." }, { status: 503 });
  }
}
