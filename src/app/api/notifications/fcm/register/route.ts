import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import {
  isServerPushReady,
  listUserFcmDevices,
  registerUserFcmToken,
  unregisterUserFcmToken,
} from "@/app/lib/server/price-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const serverReady = isServerPushReady();
    const vapidConfigured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY);
    if (!serverReady) {
      return NextResponse.json(
        { configured: false, vapidConfigured, devices: [] },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    const devices = await listUserFcmDevices(user.uid);
    return NextResponse.json(
      { configured: true, vapidConfigured, devices },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[FCM Register GET]", error);
    return NextResponse.json({ error: "Could not load push device inventory." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    if (!isServerPushReady()) {
      return NextResponse.json(
        { error: "Server Firebase Admin credentials are not configured.", code: "SERVER_PUSH_UNCONFIGURED" },
        { status: 503 }
      );
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const deviceLabel = typeof body.deviceLabel === "string" ? body.deviceLabel : "Web Browser";
    const userAgent = req.headers.get("user-agent") || "unknown";
    const record = await registerUserFcmToken(user.uid, { token, deviceLabel, userAgent });
    return NextResponse.json({
      ok: true,
      device: {
        id: record.id,
        deviceLabel: record.deviceLabel,
        platform: record.platform,
        enabled: record.enabled,
        updatedAt: record.updatedAt,
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && error.message === "INVALID_FCM_TOKEN") {
      return NextResponse.json({ error: "Invalid FCM registration token." }, { status: 400 });
    }
    console.error("[FCM Register POST]", error);
    return NextResponse.json({ error: "Could not register push device token." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    if (!isServerPushReady()) {
      return NextResponse.json(
        { error: "Server Firebase Admin credentials are not configured.", code: "SERVER_PUSH_UNCONFIGURED" },
        { status: 503 }
      );
    }
    const body = await req.json().catch(() => null);
    const tokenOrId = String(body?.token || body?.deviceId || req.nextUrl.searchParams.get("deviceId") || "").trim();
    if (!tokenOrId) {
      return NextResponse.json({ error: "Device token or ID required." }, { status: 400 });
    }
    await unregisterUserFcmToken(user.uid, tokenOrId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[FCM Register DELETE]", error);
    return NextResponse.json({ error: "Could not remove push device token." }, { status: 500 });
  }
}
