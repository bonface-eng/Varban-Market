import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureDemoAccountProvisioned } from "@/app/lib/server/demo-provisioning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => ({}));
    const requestedCode = typeof body?.referralCode === "string"
      ? body.referralCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32)
      : "";
    const { data, error } = await createAdminClient().rpc("provision_account_identity", {
      p_user_id: user.uid,
      p_referral_code: requestedCode || null,
    });
    if (error) throw error;
    const saved = data as { accountNumber?: string; referralCode?: string; referralStatus?: string } | null;
    if (!saved?.accountNumber || !saved.referralCode) {
      return NextResponse.json({ error: "Could not allocate account identifiers. Please retry." }, { status: 503 });
    }
    const demoAccount = await ensureDemoAccountProvisioned({ uid: user.uid, email: user.email });
    const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    return NextResponse.json({
      accountNumber: saved.accountNumber,
      referralCode: saved.referralCode,
      referralUrl: `${base.replace(/\/$/, "")}/register?ref=${encodeURIComponent(saved.referralCode)}`,
      referralStatus: saved.referralStatus || "none",
      demoAccount,
    });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Account identity API]", error);
    return NextResponse.json({ error: "Account identity is temporarily unavailable." }, { status: 500 });
  }
}
