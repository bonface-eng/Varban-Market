import { NextRequest, NextResponse } from "next/server";
import { randomBytes, scryptSync } from "node:crypto";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_QUESTIONS = new Set([
  "first_school", "childhood_city", "first_pet", "memorable_teacher",
  "first_job", "childhood_friend", "favourite_book", "family_nickname",
]);
const RECENT_AUTH_MAX_AGE_SECONDS = 10 * 60;

function normalizeAnswer(value: unknown): string {
  return typeof value === "string"
    ? value.normalize("NFKC").trim().replace(/\\s+/g, " ").toLocaleLowerCase("en")
    : "";
}

function hashAnswer(answer: string, salt: string): string {
  return scryptSync(answer, salt, 64).toString("hex");
}

/** verifyUser has already validated this ID token with Firebase. */
function hasRecentAuthentication(idToken: string): boolean {
  try {
    const payload = idToken.split(".")[1];
    if (!payload) return false;
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const authTime = Number(claims.auth_time);
    const now = Math.floor(Date.now() / 1000);
    return Number.isFinite(authTime)
      && authTime > 0
      && authTime <= now + 60
      && now - authTime <= RECENT_AUTH_MAX_AGE_SECONDS;
  } catch {
    return false;
  }
}

function requireRecentAuthentication(user: Awaited<ReturnType<typeof verifyUser>>) {
  if (!hasRecentAuthentication(user.idToken)) {
    throw new AuthError("For your security, sign in again before changing your recovery questions.", 428);
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const db = getAdminFirestore();
    const snapshot = await db.collection("users").doc(user.uid).collection("private").doc("securityQuestions").get();
    const data = snapshot.data();
    return NextResponse.json({
      configured: !!data?.entries && Array.isArray(data.entries) && data.entries.length === 3,
      questions: Array.isArray(data?.entries) ? data.entries.map((entry: any) => entry.questionId) : [],
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    console.error("[Account security questions] GET failed", error);
    return NextResponse.json({ error: "Security question settings are temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    if (!user.emailVerified) return NextResponse.json({ error: "Verify your email before changing security questions." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    requireRecentAuthentication(user);
    const body = await req.json().catch(() => ({}));
    if (!Array.isArray(body.entries) || body.entries.length !== 3) {
      return NextResponse.json({ error: "Choose exactly three security questions." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    const seen = new Set<string>();
    const entries = body.entries.map((entry: any) => {
      const questionId = typeof entry?.questionId === "string" ? entry.questionId : "";
      const answer = normalizeAnswer(entry?.answer);
      if (!ALLOWED_QUESTIONS.has(questionId) || seen.has(questionId) || answer.length < 3 || answer.length > 120) {
        throw new Error("INVALID_SECURITY_QUESTION_INPUT");
      }
      seen.add(questionId);
      const salt = randomBytes(16).toString("hex");
      return { questionId, salt, answerHash: hashAnswer(answer, salt) };
    });
    const db = getAdminFirestore();
    await db.collection("users").doc(user.uid).collection("private").doc("securityQuestions").set({
      entries,
      version: 1,
      updatedAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    if (error instanceof Error && error.message === "INVALID_SECURITY_QUESTION_INPUT") {
      return NextResponse.json({ error: "Use three different questions and answers between 3 and 120 characters." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    console.error("[Account security questions] POST failed", error);
    return NextResponse.json({ error: "Could not save security questions. Please try again." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    requireRecentAuthentication(user);
    const db = getAdminFirestore();
    await db.collection("users").doc(user.uid).collection("private").doc("securityQuestions").delete();
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    console.error("[Account security questions] DELETE failed", error);
    return NextResponse.json({ error: "Could not remove your security questions." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
