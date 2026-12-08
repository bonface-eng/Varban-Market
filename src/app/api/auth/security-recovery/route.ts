import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import type { Firestore } from "firebase-admin/firestore";
import { firebaseConfig } from "@/firebase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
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

async function consumeAttempts(db: Firestore, keys: string[]) {
  const now = Date.now();
  const refs = keys.map(key => db.collection("securityRecoveryRateLimits").doc(digest(key)));
  return db.runTransaction(async tx => {
    const snapshots = await Promise.all(refs.map(ref => tx.get(ref)));
    const blocked = snapshots.some(snap => {
      const data = snap.data();
      return Number(data?.blockedUntil || 0) > now;
    });
    if (blocked) return false;
    const updates = snapshots.map(snap => {
      const data = snap.data() || {};
      const started = Number(data.windowStartedAt || 0);
      const active = started > 0 && now - started < WINDOW_MS;
      const count = active ? Number(data.count || 0) + 1 : 1;
      return { windowStartedAt: active ? started : now, count, blockedUntil: count >= MAX_ATTEMPTS ? now + WINDOW_MS : 0, updatedAt: now };
    });
    updates.forEach((data, index) => tx.set(refs[index], data));
    return updates.every(data => data.count <= MAX_ATTEMPTS);
  });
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

    const db = getAdminFirestore();
    const ip = req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const allowed = await consumeAttempts(db, [
      "email:" + email,
      "ip:" + ip,
      "combined:" + email + ":" + ip,
    ]);
    if (!allowed) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }

    let userRecord;
    try {
      userRecord = await getAuth().getUserByEmail(email);
    } catch {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }
    if (!userRecord.emailVerified) {
      return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
    }

    const saved = await db.collection("users").doc(userRecord.uid).collection("private").doc("securityQuestions").get();
    const savedEntries = saved.data()?.entries;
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

    const send = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${firebaseConfig.apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestType: "PASSWORD_RESET", email }),
      cache: "no-store",
    });
    if (!send.ok) console.error("[Security recovery] Firebase could not dispatch password reset email.");
    return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
  } catch (error) {
    console.error("[Security recovery] Request failed", error);
    return NextResponse.json({ ok: true, message: "If the details match a verified account, a password-reset email will be sent." });
  }
}
