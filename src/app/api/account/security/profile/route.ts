import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const db = createUserServerClient(user.idToken);
    const { data, error } = await db.from("profiles").select("phone,role,phone_verified").eq("id", user.uid).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Account profile could not be found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ profile: { phone: data.phone, role: data.role, phoneVerified: data.phone_verified === true } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    console.error("[Account security profile] Request failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Account security details are temporarily unavailable." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
