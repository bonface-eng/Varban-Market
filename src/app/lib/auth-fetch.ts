/**
 * Authenticated fetch for our own API routes: attaches the signed-in user's
 * Supabase access token as a Bearer token. The server verifies it; nothing the
 * client puts in the body is trusted for identity.
 */
export async function authFetch(user: { getIdToken: (forceRefresh?: boolean) => Promise<string> } | null | undefined, url: string, init: RequestInit = {}) {
  if (!user) throw new Error("You must be signed in.");
  const token = await user.getIdToken();
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(url, { ...init, headers });

  // Report failed same-origin API calls without reading or transmitting response
  // bodies, which may contain user data or provider diagnostics.
  if (!response.ok && typeof window !== "undefined" && !url.startsWith("/api/admin/api-observability/client-error")) {
    void fetch("/api/admin/api-observability/client-error", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        requestPath: (() => { try { return new URL(url, window.location.origin).pathname; } catch { return "/unknown"; } })(),
        method: init.method || "GET",
        statusCode: response.status,
      }),
      keepalive: true,
    }).catch(() => undefined);
  }
  return response;
}
