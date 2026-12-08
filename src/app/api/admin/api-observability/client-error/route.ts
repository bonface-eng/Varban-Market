import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { logApiEvent } from "@/app/lib/server/api-observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => ({}));
    const requestPath = typeof body.requestPath === "string" ? body.requestPath.slice(0, 300) : "";
    const method = typeof body.method === "string" ? body.method.toUpperCase().slice(0, 10) : "GET";
    const statusCode = Number(body.statusCode);
    if (!requestPath.startsWith("/api/") || requestPath.includes("?") || !Number.isInteger(statusCode) || statusCode < 400 || statusCode > 599) {
      return NextResponse.json({ accepted: false }, { status: 400 });
    }
    await logApiEvent({
      integration: "Varban internal API",
      operation: requestPath,
      message: `Authenticated client request returned HTTP ${statusCode}.`,
      severity: statusCode >= 500 ? "error" : "warning",
      statusCode,
      requestPath,
      method,
      requestId: req.headers.get("x-vercel-id") || req.headers.get("x-request-id") || "",
      source: "internal",
      details: { reportingUid: user.uid.slice(0, 128) },
    });
    return NextResponse.json({ accepted: true }, { status: 202 });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Could not record API telemetry." }, { status: 503 });
  }
}
