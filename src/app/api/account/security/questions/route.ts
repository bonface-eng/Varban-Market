import { NextRequest, NextResponse } from "next/server";
import { randomBytes, scryptSync } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_QUESTIONS = new Set([
  "first_school", "childhood_city", "first_pet", "memorable_teacher",
  "first_job", "childhood_friend", "favourite_book", "family_nickname",
]);
const RECENT_AUTH_MAX_AGE_SECONDS = 10 * 60;
function normalizeAnswer(value: unknown): string {
  return typeof value === "string" ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en") : "";
}
function hashAnswer(answer: string, salt: string): string { return scryptSync(answer, salt, 64).toString("hex"); }
function recentAuthentication(token: string) {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1] || "", "base64url").toString("utf8"));
    const amrTimes = Array.isArray(claims.amr) ? claims.amr.map((item: any) => Number(item?.timestamp)).filter(Number.isFinite) : [];
    const authTime = Number(claims.auth_time ?? (amrTimes.length ? Math.max(...amrTimes) : claims.iat));
    const now = Math.floor(Date.now() / 1000);
    return Number.isFinite(authTime) && authTime > 0 && authTime <= now + 60 && now - authTime <= RECENT_AUTH_MAX_AGE_SECONDS;
  } catch { return false; }
}
function requireRecentAuthentication(user: Awaited<ReturnType<typeof verifyUser>>) {
  if (!recentAuthentication(user.idToken)) throw new AuthError("For your security, sign in again before changing your recovery questions.", 428);
}
function errorResponse(error: unknown) {
  if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  console.error("[Account security questions] Request failed", error instanceof Error ? error.message : "Unknown error");
  return NextResponse.json({ error: "Security question settings are temporarily unavailable. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
}

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const db = createAdminClient();
    const { data, error } = await db.from("security_question_sets").select("entries")
      .eq("user_id", user.uid).maybeSingle();
    if (error) throw error;
    const entries = Array.isArray(data?.entries) ? data.entries : [];
    return NextResponse.json({ configured: entries.length === 3, questions: entries.map((entry: any) => entry.questionId) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    if (!user.emailVerified) return NextResponse.json({ error: "Verify your email before changing security questions." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    requireRecentAuthentication(user);
    const body = await req.json().catch(() => null);
    if (!body || !Array.isArray(body.entries) || body.entries.length !== 3) return NextResponse.json({ error: "Choose exactly three security questions." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const seen = new Set<string>();
    const entries = body.entries.map((entry: any) => {
      const questionId = typeof entry?.questionId === "string" ? entry.questionId : "";
      const answer = normalizeAnswer(entry?.answer);
      if (!ALLOWED_QUESTIONS.has(questionId) || seen.has(questionId) || answer.length < 3 || answer.length > 120) throw new Error("INVALID_SECURITY_QUESTION_INPUT");
      seen.add(questionId);
      const salt = randomBytes(16).toString("hex");
      return { questionId, salt, answerHash: hashAnswer(answer, salt) };
    });
    const db = createAdminClient();
    const { error } = await db.from("security_question_sets").upsert({ user_id: user.uid, entries, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw error;
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_SECURITY_QUESTION_INPUT") return NextResponse.json({ error: "Use three different questions and answers between 3 and 120 characters." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    return errorResponse(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    requireRecentAuthentication(user);
    const db = createAdminClient();
    const { error } = await db.from("security_question_sets").delete().eq("user_id", user.uid);
    if (error) throw error;
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
