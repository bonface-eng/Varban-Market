import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { sendResendEmail, brandedEmail } from "@/app/lib/server/resend-email";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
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
    const link = await getAuth().generateEmailVerificationLink(user.email, { url: `${process.env.NEXT_PUBLIC_APP_URL || "https://www.varbanmarkets.com"}/login?verified=1`, handleCodeInApp: false });
    await sendResendEmail({ to: user.email, subject: "Confirm your Varban Markets email", html: brandedEmail("Confirm your email address", "Complete email verification to secure your Varban Markets account.", "Verify email address", link, "This verification link is single-use and expires. If it has expired, request a fresh email from the verification page.") });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message.includes("Please wait")) return NextResponse.json({ error: error.message }, { status: 429 });
    console.error("[Email verification resend]", error);
    return NextResponse.json({ error: "We could not send the verification email. Please try again later." }, { status: 503 });
  }
}
