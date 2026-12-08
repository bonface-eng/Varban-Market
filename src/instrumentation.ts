export async function onRequestError(
  error: unknown,
  request: Request,
  context: { routePath: string; routeType: string; renderSource?: string; revalidateReason?: string }
) {
  const url = new URL(request.url);
  const message = error instanceof Error ? error.message : "Unknown request error";
  // Instrumentation may be included in edge builds. Keep this hook independent
  // of Node-only database clients and leave persistence to the API handlers.
  console.error("[Request error]", {
    route: context.routePath || url.pathname,
    routeType: context.routeType,
    method: request.method,
    requestId: request.headers.get("x-vercel-id") || request.headers.get("x-request-id") || "",
    message: message.replace(/(?:Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]").slice(0, 1000),
  });
}
