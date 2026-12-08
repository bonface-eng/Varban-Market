import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { runAdminStructuredQuery } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const has = (name: string) => Boolean(process.env[name]?.trim());

const providers = [
  { id: "binance-public", name: "Binance Public Market Data", kind: "Public API", keyName: "", configured: true },
  { id: "kraken-public", name: "Kraken Public Market Data", kind: "Public API", keyName: "", configured: true },
  { id: "deriv-public", name: "Deriv Public WebSocket", kind: "Public API", keyName: "", configured: true },
  { id: "biquote", name: "Biquote Market Data", kind: "Public API", keyName: "", configured: true },
  { id: "twelve-data", name: "Twelve Data", kind: "API key", keyName: "TWELVE_DATA_API_KEY", configured: has("TWELVE_DATA_API_KEY") },
  { id: "finnhub", name: "Finnhub", kind: "API key", keyName: "FINNHUB_API_KEY", configured: has("FINNHUB_API_KEY") },
  { id: "alpha-vantage", name: "Alpha Vantage", kind: "API key", keyName: "ALPHA_VANTAGE_API_KEY", configured: has("ALPHA_VANTAGE_API_KEY") },
  { id: "firebase-admin", name: "Firebase Admin / Firestore", kind: "Internal API", keyName: "FIREBASE_SERVICE_ACCOUNT_JSON", configured: has("FIREBASE_SERVICE_ACCOUNT_JSON") },
  { id: "firebase-auth", name: "Firebase Identity Toolkit", kind: "Internal API", keyName: "NEXT_PUBLIC_FIREBASE_API_KEY", configured: has("NEXT_PUBLIC_FIREBASE_API_KEY") },
  { id: "supabase", name: "Supabase PostgreSQL", kind: "Internal API", keyName: "SUPABASE_SECRET_KEY", configured: has("NEXT_PUBLIC_SUPABASE_URL") && has("SUPABASE_SECRET_KEY") },
  { id: "cloudflare-r2", name: "Cloudflare R2", kind: "Internal API", keyName: "R2_ACCESS_KEY_ID", configured: has("R2_ACCESS_KEY_ID") && has("R2_SECRET_ACCESS_KEY") },
  { id: "mpesa", name: "Safaricom Daraja / M-Pesa", kind: "API credentials", keyName: "MPESA_CONSUMER_KEY", configured: has("MPESA_CONSUMER_KEY") && has("MPESA_CONSUMER_SECRET") },
];

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const credentials = Object.keys(process.env)
      .filter((name) => /(API_KEY|API_SECRET|SECRET|TOKEN|ACCESS_KEY|DATABASE_URL|SERVICE_ACCOUNT|PRIVATE_KEY|PASSKEY|CLIENT_SECRET|CONSUMER_KEY)/i.test(name))
      .sort()
      .map((name) => ({ name, configured: Boolean(process.env[name]?.trim()) }));
    const logs = await runAdminStructuredQuery({
      from: [{ collectionId: "apiErrorLogs" }],
      orderBy: [{ field: { fieldPath: "timestamp" }, direction: "DESCENDING" }],
      limit: 300,
    });
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      providers,
      logs: logs.filter((item) => item.category === "api_observability").slice(0, 300),
      retentionNote: "Events are stored in Firestore apiErrorLogs. API secrets and authorization headers are never returned.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin API observability]", error);
    return NextResponse.json({ error: "Could not load API error monitoring." }, { status: 503 });
  }
}
