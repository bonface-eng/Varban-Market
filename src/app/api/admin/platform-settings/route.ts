import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminDocument, commitPlatformSettings } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SAFE_FIELDS = ["maintenanceMode", "payoutRate", "minDeposit", "maxDeposit", "supportEmail", "primaryMarketProvider", "phoneOtpRequired"] as const;
function safeSettings(source: Record<string, any> | null) {
  return Object.fromEntries(SAFE_FIELDS.map(key => [key, key === "phoneOtpRequired" ? source?.[key] === true : source?.[key] ?? null]));
}

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const settings = await getAdminDocument("settings/platform");
    return NextResponse.json({ settings: safeSettings(settings) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin platform settings GET]", error);
    return NextResponse.json({ error: "Could not load platform settings." }, { status: 503 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => ({}));
    const data: Record<string, any> = {};
    if (typeof body.maintenanceMode === "boolean") data.maintenanceMode = body.maintenanceMode;
    if (typeof body.phoneOtpRequired === "boolean") data.phoneOtpRequired = body.phoneOtpRequired;
    if (typeof body.payoutRate === "number" && Number.isFinite(body.payoutRate) && body.payoutRate >= 0 && body.payoutRate <= 100) data.payoutRate = body.payoutRate;
    if (typeof body.minDeposit === "number" && Number.isFinite(body.minDeposit) && body.minDeposit >= 0) data.minDeposit = body.minDeposit;
    if (typeof body.maxDeposit === "number" && Number.isFinite(body.maxDeposit) && body.maxDeposit >= 0) data.maxDeposit = body.maxDeposit;
    if (typeof body.supportEmail === "string" && body.supportEmail.length <= 254) data.supportEmail = body.supportEmail.trim();
    if (["Automatic", "Coinbase", "TwelveData", "AlphaVantage", "Finnhub"].includes(body.primaryMarketProvider)) data.primaryMarketProvider = body.primaryMarketProvider;
    if (Object.keys(data).length === 0) return NextResponse.json({ error: "No valid settings were supplied." }, { status: 400 });
    if (data.minDeposit !== undefined && data.maxDeposit !== undefined && data.minDeposit > data.maxDeposit) {
      return NextResponse.json({ error: "Minimum deposit cannot exceed maximum deposit." }, { status: 400 });
    }
    await commitPlatformSettings(data, { email: admin.email, uid: admin.uid });
    return NextResponse.json({ success: true, settings: safeSettings(data) });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin platform settings PUT]", error);
    return NextResponse.json({ error: "Could not save platform settings." }, { status: 503 });
  }
}
