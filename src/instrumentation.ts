import { logApiEvent, errorMessage } from "@/app/lib/server/api-observability";

export async function onRequestError(
  error: unknown,
  request: Request,
  context: { routePath: string; routeType: string; renderSource?: string; revalidateReason?: string }
) {
  const url = new URL(request.url);
  await logApiEvent({
    integration: "Varban internal API",
    operation: context.routePath || url.pathname,
    message: errorMessage(error),
    severity: "critical",
    requestPath: context.routePath || url.pathname,
    method: request.method,
    requestId: request.headers.get("x-vercel-id") || request.headers.get("x-request-id") || "",
    source: "internal",
    details: {
      routeType: context.routeType,
      renderSource: context.renderSource || "",
      revalidateReason: context.revalidateReason || "",
    },
  });
}
