import "server-only";
import { createAdminDocument } from "@/app/lib/server/firestore-admin-rest";

export type ApiLogInput = {
  integration: string;
  operation: string;
  message: string;
  severity?: "warning" | "error" | "critical";
  statusCode?: number;
  errorCode?: string;
  endpoint?: string;
  requestPath?: string;
  method?: string;
  durationMs?: number;
  requestId?: string;
  keyName?: string;
  keyConfigured?: boolean;
  source?: "external" | "internal";
  details?: Record<string, unknown>;
};

function safeText(value: unknown, max = 500): string {
  return String(value ?? "").replace(/(?:Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/([?&](?:api_key|apikey|token|key|secret|password)=)[^&\s]+/gi, "$1[REDACTED]")
    .slice(0, max);
}

function safeEndpoint(value?: string): string {
  if (!value) return "";
  try {
    const url = new URL(value);
    return safeText(url.origin + url.pathname, 300);
  } catch {
    return safeText(value.split("?")[0], 300);
  }
}

export async function logApiEvent(input: ApiLogInput): Promise<void> {
  try {
    const details = input.details && typeof input.details === "object" ? input.details : {};
    await createAdminDocument("apiErrorLogs", {
      timestamp: new Date(),
      category: "api_observability",
      integration: safeText(input.integration, 100),
      operation: safeText(input.operation, 120),
      severity: input.severity || "error",
      status: "error",
      statusCode: Number.isFinite(input.statusCode) ? input.statusCode : null,
      errorCode: safeText(input.errorCode, 120),
      message: safeText(input.message, 1000),
      endpoint: safeEndpoint(input.endpoint),
      requestPath: safeText(input.requestPath, 300),
      httpMethod: safeText(input.method, 12),
      durationMs: Number.isFinite(input.durationMs) ? Math.max(0, Number(input.durationMs)) : null,
      requestId: safeText(input.requestId, 160),
      keyName: safeText(input.keyName, 100),
      keyConfigured: input.keyConfigured === true,
      source: input.source || "external",
      details: Object.fromEntries(Object.entries(details)
        .filter(([key]) => !/(key|secret|token|password|authorization|credential|private)/i.test(key))
        .slice(0, 20)
        .map(([key, value]) => [
          safeText(key, 80),
          typeof value === "string" ? safeText(value, 300)
            : value === null || typeof value === "number" || typeof value === "boolean" ? value
            : safeText(JSON.stringify(value), 500),
        ])),
    });
  } catch (loggingError) {
    // Never allow observability failures to break the business request.
    console.error("[API observability] Could not persist event:", loggingError instanceof Error ? loggingError.message : "Unknown error");
  }
}

export function errorMessage(error: unknown): string {
  return safeText(error instanceof Error ? error.message : String(error || "Unknown API error"), 1000);
}
