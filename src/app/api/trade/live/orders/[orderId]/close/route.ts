import { NextRequest, NextResponse } from "next/server";
import { verifyUser } from "@/app/lib/server/verify-admin";
import { closeStandardLivePosition } from "@/app/lib/server/trading/live-orders";
import { liveErrorResponse } from "../../../_errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, context: { params: Promise<{ orderId: string }> }) {
  try {
    const user = await verifyUser(req);
    const { orderId } = await context.params;
    if (!/^LIVE-[a-f0-9]{32}$/.test(orderId || "")) return NextResponse.json({ error: "POSITION_NOT_FOUND" }, { status: 404 });
    const result = await closeStandardLivePosition({ uid: user.uid, positionId: orderId });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return liveErrorResponse(error, "Standard live close");
  }
}
