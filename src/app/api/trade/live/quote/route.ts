import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createStandardHouseQuote } from "@/app/lib/server/trading/standard-live-quotes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyUser(req);
    const symbol = new URL(req.url).searchParams.get("symbol") || "";
    const quote = await createStandardHouseQuote(symbol);
    return NextResponse.json({ ...quote, source: "VARBAN_HOUSE", referenceSource: quote.referenceProvider }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message.split(":")[0] : "HOUSE_QUOTE_UNAVAILABLE";
    console.error("[Standard house quote]", error);
    return NextResponse.json({ error: "A fresh executable house quote is not available.", code }, { status: 503 });
  }
}
