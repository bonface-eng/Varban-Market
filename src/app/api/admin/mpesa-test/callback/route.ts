import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { hashMpesaCallbackToken } from "@/app/lib/server/mpesa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  if (token.length < 40 || token.length > 128) return NextResponse.json({ error: "Not found." }, { status: 404 });
  try {
    const db = getAdminFirestore();
    const mappingRef = db.collection("adminMpesaTestCallbacks").doc(hashMpesaCallbackToken(token));
    const mapping = await mappingRef.get();
    if (!mapping.exists) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const testId = String(mapping.data()?.testId || "");
    if (!/^[0-9a-f-]{36}$/i.test(testId)) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const payload = await req.json().catch(() => null);
    const callback = (payload as any)?.Body?.stkCallback;
    const testRef = db.collection("adminMpesaTests").doc(testId);
    await testRef.update({
      callbackReceivedAt: Date.now(),
      callbackResultCode: callback?.ResultCode == null ? null : String(callback.ResultCode).slice(0, 24),
      callbackResultDescription: String(callback?.ResultDesc || "Safaricom callback received.").slice(0, 240),
      updatedAt: Date.now(),
    });
    // Callback payloads are notifications only. The admin test route queries
    // Daraja directly and this collection is never connected to wallet credit.
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Test callback recorded." });
  } catch (error) {
    console.error("[Admin M-Pesa test callback]", error);
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Callback received for review." });
  }
}
