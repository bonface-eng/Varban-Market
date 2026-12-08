import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { firebaseConfig } from "@/firebase/config";
import { isMpesaConfigured } from "@/app/lib/server/mpesa";
import { parseServiceAccountJson } from "@/app/lib/server/firebase-service-account";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const has = (key: string) => Boolean(process.env[key]?.trim());
function serviceAccountValid() {
  try {
    const value = parseServiceAccountJson(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "");
    return value.project_id === firebaseConfig.projectId;
  } catch { return false; }
}
export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const firebaseReady = serviceAccountValid();
    const checks = [
      { id: "firebase-admin", name: "Firebase server credentials", category: "Core", status: firebaseReady ? "ready" : "missing", required: true, message: firebaseReady ? "Service account JSON is parseable, contains a valid PEM key, and matches this Firebase project." : "FIREBASE_SERVICE_ACCOUNT_JSON is missing, malformed, missing required fields, has an invalid PEM key, or belongs to another project." },
      { id: "pin-secret", name: "Dedicated admin PIN signing secret", category: "Security", status: has("ADMIN_PIN_SESSION_SECRET") ? "ready" : has("FIREBASE_SERVICE_ACCOUNT_JSON") ? "warning" : "missing", required: false, message: has("ADMIN_PIN_SESSION_SECRET") ? "A dedicated signing secret is configured." : "The PIN service falls back to the Firebase service-account value. Configure a separate high-entropy ADMIN_PIN_SESSION_SECRET." },
      { id: "r2-endpoint", name: "Cloudflare R2 endpoint", category: "Storage", status: has("R2_ENDPOINT") ? "ready" : "missing", required: true, message: has("R2_ENDPOINT") ? "Storage endpoint is configured." : "Set R2_ENDPOINT in Vercel environment variables." },
      { id: "r2-access", name: "Cloudflare R2 access key", category: "Storage", status: has("R2_ACCESS_KEY_ID") ? "ready" : "missing", required: true, message: has("R2_ACCESS_KEY_ID") ? "Access key is present; its value is never displayed." : "Set R2_ACCESS_KEY_ID in Vercel environment variables." },
      { id: "r2-secret", name: "Cloudflare R2 secret key", category: "Storage", status: has("R2_SECRET_ACCESS_KEY") ? "ready" : "missing", required: true, message: has("R2_SECRET_ACCESS_KEY") ? "Secret key is present; its value is never displayed." : "Set R2_SECRET_ACCESS_KEY in Vercel environment variables." },
      { id: "r2-bucket", name: "Cloudflare R2 bucket", category: "Storage", status: has("R2_BUCKET_NAME") ? "ready" : "warning", required: false, message: has("R2_BUCKET_NAME") ? "Bucket name is configured." : "The application currently falls back to the default bucket name varbanmarkets. Set R2_BUCKET_NAME explicitly." },
      { id: "r2-public-url", name: "Public storage URL", category: "Storage", status: has("NEXT_PUBLIC_R2_PUBLIC_URL") ? "ready" : "warning", required: false, message: has("NEXT_PUBLIC_R2_PUBLIC_URL") ? "Public asset URL is configured." : "NEXT_PUBLIC_R2_PUBLIC_URL is not set. Public R2 assets may not resolve." },
      { id: "mpesa", name: "M-Pesa collections", category: "Payments", status: isMpesaConfigured() ? "warning" : "missing", required: true, message: isMpesaConfigured() ? "Daraja server configuration is present. Confirm Safaricom Go Live approval, production credentials, shortcode/passkey, public HTTPS callback URL, exchange rate, and a real low-value callback-to-wallet reconciliation before accepting live funds." : "Configure MPESA_ENVIRONMENT=production, MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY, MPESA_CALLBACK_BASE_URL, and MPESA_KES_PER_USD as server-only Vercel environment variables." },
      { id: "airtel", name: "Airtel Money collections", category: "Payments", status: "disabled", required: false, message: "Payment initiation is deliberately disabled until signed callbacks, idempotent reconciliation and trusted settlement are implemented. Do not enable by adding credentials alone." },
      { id: "twelve-data", name: "Twelve Data market data", category: "Market data", status: has("TWELVE_DATA_API_KEY") ? "ready" : "warning", required: false, message: has("TWELVE_DATA_API_KEY") ? "TWELVE_DATA_API_KEY is present." : "Optional provider fallback is not configured. Add TWELVE_DATA_API_KEY as a server-only Vercel environment variable." },
      { id: "finnhub", name: "Finnhub market data", category: "Market data", status: has("FINNHUB_API_KEY") ? "ready" : "warning", required: false, message: has("FINNHUB_API_KEY") ? "FINNHUB_API_KEY is present." : "No server environment key found. Move any legacy key from the protected platform settings document into Vercel environment variables, then rotate it." },
      { id: "alpha", name: "Alpha Vantage market data", category: "Market data", status: has("ALPHA_VANTAGE_API_KEY") ? "ready" : "warning", required: false, message: has("ALPHA_VANTAGE_API_KEY") ? "ALPHA_VANTAGE_API_KEY is present." : "No server environment key found. Check whether it is configured in the admin platform settings document." }
    ];
    return NextResponse.json({ generatedAt: new Date().toISOString(), checks, summary: { total: checks.length, missingRequired: checks.filter(x => x.required && x.status === "missing").length, warnings: checks.filter(x => x.status === "warning").length, disabled: checks.filter(x => x.status === "disabled").length } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin security status]", error);
    return NextResponse.json({ error: "Could not check security configuration." }, { status: 503 });
  }
}
