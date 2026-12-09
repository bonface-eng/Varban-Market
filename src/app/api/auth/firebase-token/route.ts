import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyUser } from "@/app/lib/server/verify-admin";
import { getAdminAuth } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, private" };

/** Exchange a verified Supabase identity for a Firebase session with the same UID. */
export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const customToken = await getAdminAuth().createCustomToken(user.uid, {
      supabase_email: user.email,
      supabase_email_verified: user.emailVerified,
    });
    return NextResponse.json({ customToken }, { headers: noStore });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: noStore });
    }
    console.error("[Firebase session bridge] Could not issue Firebase session:", error);
    return NextResponse.json(
      { error: "Could not initialize your account data session. Please try again." },
      { status: 503, headers: noStore }
    );
  }
}
