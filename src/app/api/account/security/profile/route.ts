import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createUserServerClient } from "@/lib/supabase/user-server";
import { backendFailure } from "@/lib/supabase/api-error";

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
    const result = backendFailure(error, "Account security details");
    return NextResponse.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
  }
}
