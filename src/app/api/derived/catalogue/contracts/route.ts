import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getVarbanDerivedContractCatalogue } from "@/app/lib/server/deriv-public-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const symbol = new URL(req.url).searchParams.get("symbol") || "";
    if (!symbol) return NextResponse.json({ error: "A Deriv symbol is required." }, { status: 400 });
    const catalogue = await getVarbanDerivedContractCatalogue(symbol);
    return NextResponse.json(catalogue, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "DERIV_CATALOGUE_UNAVAILABLE";
    console.error("[Deriv contract catalogue]", error);
    return NextResponse.json({ error: code }, { status: code.startsWith("DERIV_SYMBOL") ? 404 : 503 });
  }
}
