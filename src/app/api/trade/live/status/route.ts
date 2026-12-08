import { NextRequest, NextResponse } from "next/server";
import { verifyUser } from "@/app/lib/server/verify-admin";
import { getStandardLiveStatus } from "@/app/lib/server/trading/live-orders";
import { getDerivedLiveStatus } from "@/app/lib/server/derived-live-execution";
import { liveErrorResponse } from "../_errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Client-safe live-trading status. Internal approval and readiness detail is never returned. */
export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const market = req.nextUrl.searchParams.get("market");
    if (market !== "standard" && market !== "derived") return NextResponse.json({ error: "INVALID_ORDER" }, { status: 400 });
    const status = market === "standard" ? await getStandardLiveStatus(user.uid) : await getDerivedLiveStatus(user.uid);
    return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return liveErrorResponse(error, "Live status");
  }
}
