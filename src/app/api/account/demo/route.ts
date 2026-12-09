import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { ensureDemoAccountProvisioned, resetDemoAccountFunds } from "@/app/lib/server/demo-provisioning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const demo = await ensureDemoAccountProvisioned({ uid: user.uid, email: user.email });
    return NextResponse.json({ ok: true, ...demo }, { headers: noStore });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: noStore });
    }
    console.error("[Demo account API GET]", error);
    return NextResponse.json(
      { error: "Unable to load your demo account right now." },
      { status: 500, headers: noStore }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => ({}));
    if (body?.action === "reset") {
      const reset = await resetDemoAccountFunds({ uid: user.uid, email: user.email });
      return NextResponse.json({ ok: true, ...reset }, { headers: noStore });
    }
    const demo = await ensureDemoAccountProvisioned({ uid: user.uid, email: user.email });
    return NextResponse.json({ ok: true, ...demo }, { headers: noStore });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: noStore });
    }
    console.error("[Demo account API POST]", error);
    return NextResponse.json(
      { error: "Unable to provision demo account right now." },
      { status: 500, headers: noStore }
    );
  }
}
