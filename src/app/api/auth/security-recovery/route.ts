import { NextRequest, NextResponse } from "next/server";
import { createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QUESTIONS = new Set([
  "first_school", "childhood_city", "first_pet", "memorable_teacher",
  "first_job", "childhood_friend", "favourite_book", "family_nickname",
]);

function normalize(value: unknown): string {
  return typeof value === "string"
    ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en")
    : "";
}
function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
function matches(answer: string, salt: string, expected: string): boolean {
  const actual = scryptSync(answer, salt, 64);
  const stored = Buffer.from(expected, "hex");
  return stored.length === actual.length && timingSafeEqual(actual, stored);
}


export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (!email || email.length > 254 || !email.includes("@") || entries.length !== 3) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }
    const parsed = entries.map((entry: any) => ({
      questionId: typeof entry?.questionId === "string" ? entry.questionId : "",
      answer: normalize(entry?.answer),
    }));
    const ids = parsed.map(entry => entry.questionId);
    if (parsed.some(entry => !QUESTIONS.has(entry.questionId) || entry.answer.length < 3 || entry.answer.length > 120) || new Set(ids).size !== 3) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }

    const supabase = createAdminClient();
    const ip = req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const { data: allowed, error: rateLimitError } = await supabase.rpc("consume_security_recovery_attempts", {
      p_key_hashes: ["email:" + email, "ip:" + ip, "combined:" + email + ":" + ip].map(digest),
    });
    if (rateLimitError) throw rateLimitError;
    if (allowed !== true) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }

    const { data: profile, error: profileError } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
    if (profileError || !profile?.id) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }
    const { data: userData, error: userError } = await supabase.auth.admin.getUserById(profile.id);
    if (userError || !userData.user?.email_confirmed_at || userData.user.banned_until) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }

    const { data: saved, error: savedError } = await supabase.from("security_question_sets")
      .select("entries").eq("user_id", profile.id).maybeSingle();
    if (savedError) throw savedError;
    const savedEntries = saved?.entries;
    if (!Array.isArray(savedEntries) || savedEntries.length !== 3) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }

    const suppliedById = new Map<string, string>(parsed.map(entry => [entry.questionId, entry.answer] as [string, string]));
    let valid = true;
    for (const savedEntry of savedEntries) {
      const answer = suppliedById.get(savedEntry.questionId);
      const salt = String(savedEntry.salt || "");
      const answerHash = String(savedEntry.answerHash || "");
      const normalized = answer || "invalid-answer-placeholder";
      const match = salt && answerHash ? matches(normalized, salt, answerHash) : false;
      valid = valid && !!answer && match;
    }
    if (!valid) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin}/auth/callback?next=${encodeURIComponent("/auth/action?mode=recovery")}`,
    });
    if (resetError) console.error("[Security recovery] Supabase could not dispatch password reset email.");
    return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
  } catch (error) {
    console.error("[Security recovery] Request failed", error);
    return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
  }
}
