import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req);
    const supabase = createAdminClient();
    const { data, error } = await supabase.from("profiles").update({ phone_verified: false, phone_verified_at: null, phone_verification_disabled_at: new Date().toISOString() }).eq("id", uid).select("id").maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Your account profile could not be found." }, { status: 404 });
    const { error: otpError } = await supabase.from("account_phone_otp").delete().eq("user_id", uid);
    if (otpError) throw otpError;
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Phone verification disable]", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Phone verification could not be disabled. Please retry." }, { status: 500 });
  }
}
