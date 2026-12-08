import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import {
  createUserPriceAlert,
  isServerPushReady,
  listUserPriceAlerts,
} from "@/app/lib/server/price-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    if (!isServerPushReady()) {
      return NextResponse.json(
        { error: "Server Firebase Admin credentials are not configured.", code: "SERVER_PUSH_UNCONFIGURED" },
        { status: 503 }
      );
    }
    const alerts = await listUserPriceAlerts(user.uid);
    return NextResponse.json({ alerts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[Price Alerts GET]", error);
    return NextResponse.json({ error: "Could not load price alerts." }, { status: 500 });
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
    const alert = await createUserPriceAlert(user.uid, body);
    return NextResponse.json({ ok: true, alert }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not create price alert.";
    if (
      msg.includes("Select a valid") ||
      msg.includes("Target price") ||
      msg.includes("Alert condition") ||
      msg.includes("Invalid price alert") ||
      msg.includes("Enable at least one") ||
      msg.includes("Reference price")
    ) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error("[Price Alerts POST]", error);
    return NextResponse.json({ error: "Could not create price alert." }, { status: 500 });
  }
}
