import { NextResponse } from "next/server";
import { AuthError } from "@/app/lib/server/verify-admin";
import { LIVE_ERROR_STATUS } from "@/app/lib/server/trading/live-order-core";

/** Maps service error codes to HTTP responses. Unknown errors are logged and returned generically. */
export function liveErrorResponse(error: unknown, label: string) {
  if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
  const code = error instanceof Error ? error.message : "";
  if (code === "ACCOUNT_NOT_FOUND") return NextResponse.json({ error: code }, { status: 404 });
  if (code in LIVE_ERROR_STATUS) return NextResponse.json({ error: code }, { status: LIVE_ERROR_STATUS[code], headers: { "Cache-Control": "no-store" } });
  console.error(`[${label}]`, error);
  return NextResponse.json({ error: "LIVE_UNAVAILABLE" }, { status: 503 });
}
