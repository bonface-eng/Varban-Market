import { createHmac, pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { NextRequest } from "next/server";

const pbkdf2Async = promisify(pbkdf2);
export const ADMIN_PIN_COOKIE = "varban_admin_pin";
export const ADMIN_PIN_SESSION_TTL_SECONDS = 30 * 60;
const PBKDF2_ITERATIONS = 310_000;
const HASH_BYTES = 32;

function signingSecret(): string {
  const secret = process.env.ADMIN_PIN_SESSION_SECRET || process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!secret) throw new Error("Admin PIN signing secret is not configured.");
  return secret;
}

export async function hashAdminPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await pbkdf2Async(pin, salt, PBKDF2_ITERATIONS, HASH_BYTES, "sha256");
  return `v1$pbkdf2-sha256$${PBKDF2_ITERATIONS}$${salt.toString("base64url")}$${Buffer.from(derived).toString("base64url")}`;
}

export async function verifyAdminPin(pin: string, encoded: string): Promise<boolean> {
  const parts = encoded.split("$");
  if (parts.length !== 5 || parts[0] !== "v1" || parts[1] !== "pbkdf2-sha256") return false;
  const iterations = Number(parts[2]);
  if (!Number.isInteger(iterations) || iterations < 100_000 || iterations > 1_000_000) return false;
  try {
    const salt = Buffer.from(parts[3], "base64url");
    const expected = Buffer.from(parts[4], "base64url");
    if (salt.length !== 16 || expected.length !== HASH_BYTES) return false;
    const actual = Buffer.from(await pbkdf2Async(pin, salt, iterations, HASH_BYTES, "sha256"));
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function signature(payload: string): string {
  return createHmac("sha256", signingSecret()).update(payload).digest("base64url");
}

export function createAdminPinSession(uid: string): { value: string; expiresAt: Date } {
  const expiresAt = new Date(Date.now() + ADMIN_PIN_SESSION_TTL_SECONDS * 1000);
  const payload = Buffer.from(JSON.stringify({ uid, exp: Math.floor(expiresAt.getTime() / 1000) })).toString("base64url");
  return { value: `${payload}.${signature(payload)}`, expiresAt };
}

export function hasValidAdminPinSession(req: NextRequest, uid: string): boolean {
  const token = req.cookies.get(ADMIN_PIN_COOKIE)?.value || "";
  const [payload, suppliedSignature, extra] = token.split(".");
  if (!payload || !suppliedSignature || extra) return false;
  try {
    const expected = Buffer.from(signature(payload));
    const supplied = Buffer.from(suppliedSignature);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return false;
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return decoded.uid === uid && Number.isInteger(decoded.exp) && decoded.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
