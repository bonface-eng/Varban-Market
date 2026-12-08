import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { createAdminClient } from "@/lib/supabase/admin";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req, { allowUnverified: true });
    const db = getAdminFirestore();
    const resendRef = db.doc(`emailVerificationResendLimits/${user.uid}`);
    const now = Date.now();
    await db.runTransaction(async tx => {
      const snap = await tx.get(resendRef);
      const lastSentAt = Number(snap.data()?.lastSentAt || 0);
      if (now - lastSentAt < 60_000) throw new Error("Please wait before requesting another verification email.");
      tx.set(resendRef, { lastSentAt: now, updatedAt: now });
    });
    if (!user.email) return NextResponse.json({ error: "An email address is required." }, { status: 400 });
    const { error: resendError } = await createAdminClient().auth.resend({
      type: "signup",
      email: user.email,
      options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin}/auth/callback?next=${encodeURIComponent("/sign-in-success")}` },
    });
    if (resendError) throw resendError;
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message.includes("Please wait")) return NextResponse.json({ error: error.message }, { status: 429 });
    console.error("[Email verification resend]", error);
    return NextResponse.json({ error: "We could not send the verification email. Please try again later." }, { status: 503 });
  }
}
