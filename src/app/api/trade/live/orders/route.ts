import { NextRequest, NextResponse } from "next/server";
import { verifyAdminIdentity, verifyUser } from "@/app/lib/server/verify-admin";
import { placeStandardLiveOrder } from "@/app/lib/server/trading/live-orders";
import { parsePlaceOrderBody } from "@/app/lib/server/trading/live-order-core";
import { liveErrorResponse } from "../_errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    let isAdmin = false;
    let user;
    
    try {
      user = await verifyAdminIdentity(req);
      isAdmin = true;
    } catch {
      user = await verifyUser(req);
    }

    const parsed = parsePlaceOrderBody(await req.json().catch(() => null));
    if (parsed.ok === false) throw new Error(parsed.code);
    
    const result = await placeStandardLiveOrder({ 
      uid: user.uid, 
      idempotencyKey: req.headers.get("idempotency-key") || "", 
      order: parsed.value,
      isAdmin
    });
    
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return liveErrorResponse(error, "Standard live order");
  }
}
