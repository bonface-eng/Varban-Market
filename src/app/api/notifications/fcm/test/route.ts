import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { dispatchFcmNotificationToUser, isServerPushReady } from "@/app/lib/server/price-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    if (!isServerPushReady()) {
      return NextResponse.json(
        { error: "Server Firebase Admin credentials are not configured.", code: "SERVER_PUSH_UNCONFIGURED" },
        { status: 503 }
      );
    }

    const now = Date.now();
    const title = "Skydale Global Market · Push Active";
    const body = "Firebase Cloud Messaging is verified and ready for live price alerts.";
    const link = "/client/alerts";

    const db = getAdminFirestore();
    const notifId = `notif_test_${now}`;
    await db.doc(`users/${user.uid}/notifications/${notifId}`).set({
      id: notifId,
      type: "PRICE_ALERT_TEST",
      title,
      body,
      link,
      read: false,
      createdAt: now,
    });

    const result = await dispatchFcmNotificationToUser(user.uid, {
      title,
      body,
      link,
      tag: "varban-test-push",
      data: { type: "PRICE_ALERT_TEST", triggeredAt: String(now), link },
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[FCM Test POST]", error);
    return NextResponse.json({ error: "Could not dispatch test push notification." }, { status: 500 });
  }
}
