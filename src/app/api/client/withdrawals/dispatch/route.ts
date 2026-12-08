import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyUser } from "@/app/lib/server/verify-admin";
import { autoDispatchWithdrawal } from "@/app/lib/server/automatic-withdrawals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    const transactionId = String(body?.transactionId || "");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(transactionId)) {
      return NextResponse.json({ error: "Invalid withdrawal reference." }, { status: 400 });
    }
    const result = await autoDispatchWithdrawal(user.uid, transactionId);
    if (result.ok) return NextResponse.json({ ok: true, status: result.status, payoutAmountKes: result.payoutAmountKes }, { status: 202 });
    const status = result.status === "NOT_FOUND" ? 404 : result.status === "ALREADY_ACTIONED" ? 409 : result.status === "HELD_FOR_KYC" ? 403 : 503;
    return NextResponse.json({ ok: false, status: result.status, error: "message" in result ? result.message : "The withdrawal could not be dispatched." }, { status });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Client automatic withdrawal dispatch]", error);
    return NextResponse.json({ error: "The withdrawal could not be dispatched automatically." }, { status: 503 });
  }
}
