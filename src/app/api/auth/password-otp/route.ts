import { NextRequest, NextResponse } from "next/server";
import { createHash, randomInt } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import type { DocumentReference } from "firebase-admin/firestore";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { sendResendEmail, brandedEmail } from "@/app/lib/server/resend-email";
import { evaluatePassword } from "@/app/lib/password-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const pepper = () => { const value = process.env.EMAIL_OTP_PEPPER; if (!value) throw new Error("EMAIL_OTP_PEPPER is not configured."); return value; };
async function consumeCode(ref: DocumentReference, expectedHash: string) {
  const db = getAdminFirestore();
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const data = snap.data();
    if (!data || data.used === true || Number(data.expiresAt || 0) < Date.now() || Number(data.attempts || 0) >= 5) return false;
    if (data.codeHash !== expectedHash) {
      tx.update(ref, { attempts: Number(data.attempts || 0) + 1 });
      return false;
    }
    tx.update(ref, { used: true, usedAt: Date.now(), codeHash: null });
    return true;
  });
}
async function issue(uid: string, email: string, purpose: "reset" | "change") {
  const code = String(randomInt(0, 1000000)).padStart(6, "0");
  const db = getAdminFirestore();
  const ref = db.doc(`emailOtpChallenges/${hash(uid + ":" + purpose)}`);
  const now = Date.now();
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const previous = snap.data();
    if (previous && now - Number(previous.createdAt || 0) < 60_000) throw new Error("Please wait before requesting another verification code.");
    tx.set(ref, { uid, email, purpose, codeHash: hash(pepper() + ":" + code), expiresAt: now + 10 * 60_000, attempts: 0, used: false, createdAt: now });
  });
  await sendResendEmail({ to: email, subject: purpose === "reset" ? "Your Varban Markets password reset code" : "Confirm your password change", html: brandedEmail(purpose === "reset" ? "Password reset code" : "Password change verification", `Your one-time verification code is ${code}. It expires in 10 minutes and can only be used once.`, undefined, undefined, "Never share this code. Varban Markets support will never ask you for it.") });
}
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action;
    const db = getAdminFirestore();
    if (action === "request-reset") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (!email || email.length > 254 || !email.includes("@")) return NextResponse.json({ ok: true });
      try {
        const record = await getAuth().getUserByEmail(email);
        if (record.emailVerified && record.disabled !== true) await issue(record.uid, email, "reset");
      } catch { /* Keep account enumeration private. */ }
      return NextResponse.json({ ok: true, message: "If the account is eligible, a password reset code has been sent." });
    }
    if (action === "confirm-reset") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const code = typeof body.code === "string" ? body.code.trim() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const policy = evaluatePassword(password);
      if (!email || !/^\d{6}$/.test(code) || !policy.valid) return NextResponse.json({ error: "Enter the six-digit code and a password that meets the security policy." }, { status: 400 });
      const record = await getAuth().getUserByEmail(email);
      const ref = db.doc(`emailOtpChallenges/${hash(record.uid + ":reset")}`);
      const consumed = await consumeCode(ref, hash(pepper() + ":" + code));
      if (!consumed) return NextResponse.json({ error: "The code is invalid or expired. Request a new code." }, { status: 400 });
      await getAuth().updateUser(record.uid, { password });
      await getAuth().revokeRefreshTokens(record.uid);
      return NextResponse.json({ ok: true });
    }
    if (action === "request-change" || action === "confirm-change") {
      const user = await verifyUser(req);
      const ref = db.doc(`emailOtpChallenges/${hash(user.uid + ":change")}`);
      if (action === "request-change") {
        if (!user.email) return NextResponse.json({ error: "Your account has no verified email address." }, { status: 400 });
        await issue(user.uid, user.email, "change");
        return NextResponse.json({ ok: true });
      }
      const code = typeof body.code === "string" ? body.code.trim() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const policy = evaluatePassword(password);
      if (!/^\d{6}$/.test(code) || !policy.valid) return NextResponse.json({ error: "Enter a valid six-digit code and password that meets the security policy." }, { status: 400 });
      const consumed = await consumeCode(ref, hash(pepper() + ":" + code));
      if (!consumed) return NextResponse.json({ error: "The code is invalid or expired. Request a new code." }, { status: 400 });
      await getAuth().updateUser(user.uid, { password });
      await getAuth().revokeRefreshTokens(user.uid);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unsupported password OTP action." }, { status: 400 });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Password OTP]", error);
    return NextResponse.json({ error: "Password verification is temporarily unavailable." }, { status: 503 });
  }
}
