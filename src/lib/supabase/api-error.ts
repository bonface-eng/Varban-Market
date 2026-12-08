/** Safe HTTP translation for PostgREST failures; never returns provider details. */
export function backendFailure(error: unknown, feature: string) {
  const value = error && typeof error === "object" ? error as { code?: unknown; message?: unknown } : {};
  const code = typeof value.code === "string" ? value.code : "";
  const message = error instanceof Error ? error.message : typeof value.message === "string" ? value.message : "";
  const schemaNotReady = ["PGRST204", "PGRST205", "42P01", "42703"].includes(code);
  const missingCredential = /SUPABASE_(?:SECRET_KEY|URL|PUBLISHABLE_KEY) is not configured|Supabase is not configured|configuration points to the wrong project/i.test(message);
  const temporarilyUnavailable = error instanceof TypeError || /fetch failed|network|timeout/i.test(message);
  const status = schemaNotReady || missingCredential || temporarilyUnavailable ? 503 : 500;
  const responseCode = schemaNotReady ? "SUPABASE_SCHEMA_NOT_READY" : missingCredential ? "SUPABASE_SERVER_CREDENTIAL_MISSING" : temporarilyUnavailable ? "SUPABASE_TEMPORARILY_UNAVAILABLE" : "BACKEND_OPERATION_FAILED";
  const detail = schemaNotReady || missingCredential
    ? `${feature} storage is not initialized. Apply the pending Supabase migration and verify the server key configuration.`
    : temporarilyUnavailable
      ? `${feature} service is temporarily unavailable. Please retry.`
      : `${feature} could not be completed. Please retry or contact support.`;
  console.error(`[${feature}] Backend request failed`, { code: code || "unknown", category: responseCode });
  return { status, body: { error: detail, code: responseCode } };
}
