import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import {
  deleteUserPriceAlert,
  isServerPushReady,
  updateUserPriceAlert,
} from "@/app/lib/server/price-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ alertId: string }> }
) {
  try {
    const user = await verifyUser(req);
    if (!isServerPushReady()) {
      return NextResponse.json(
        { error: "Server Firebase Admin credentials are not configured.", code: "SERVER_PUSH_UNCONFIGURED" },
        { status: 503 }
      );
    }
    const { alertId } = await context.params;
    if (!alertId || !/^[a-zA-Z0-9_-]{3,128}$/.test(alertId)) {
      return NextResponse.json({ error: "Invalid alert identifier." }, { status: 400 });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }
    const alert = await updateUserPriceAlert(user.uid, alertId, body);
    return NextResponse.json({ ok: true, alert });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && error.message === "ALERT_NOT_FOUND") {
      return NextResponse.json({ error: "Price alert not found." }, { status: 404 });
    }
    if (error instanceof Error && (error.message.includes("Invalid") || error.message.includes("Target price") || error.message.includes("Enable at least one"))) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[Price Alerts PATCH]", error);
    return NextResponse.json({ error: "Could not update price alert." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ alertId: string }> }
) {
  try {
    const user = await verifyUser(req);
    if (!isServerPushReady()) {
      return NextResponse.json(
        { error: "Server Firebase Admin credentials are not configured.", code: "SERVER_PUSH_UNCONFIGURED" },
        { status: 503 }
      );
    }
    const { alertId } = await context.params;
    if (!alertId || !/^[a-zA-Z0-9_-]{3,128}$/.test(alertId)) {
      return NextResponse.json({ error: "Invalid alert identifier." }, { status: 400 });
    }
    await deleteUserPriceAlert(user.uid, alertId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && error.message === "ALERT_NOT_FOUND") {
      return NextResponse.json({ error: "Price alert not found." }, { status: 404 });
    }
    console.error("[Price Alerts DELETE]", error);
    return NextResponse.json({ error: "Could not delete price alert." }, { status: 500 });
  }
}
