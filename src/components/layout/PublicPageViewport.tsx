"use client";

import { usePathname } from "next/navigation";
import { useUser } from "@/firebase";

/**
 * Public pages flow with the document so browser, touch, keyboard, and
 * scrollbar scrolling all use the native page. Workspace routes keep their
 * existing dedicated scroll surface.
 */
export default function PublicPageViewport({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const { user, loading } = useUser();

  const isHelpRoute = pathname === "/help" || pathname.startsWith("/help/");
  const isAlwaysWorkspaceRoute = pathname.startsWith("/client") || pathname.startsWith("/admin");
  const isLegacyWorkspaceRoute = new Set([
    "/dashboard", "/terminal", "/bots", "/automations", "/account",
    "/orders", "/history", "/referral", "/calendar", "/positions",
    "/portfolio", "/wallet", "/watchlist", "/news",
  ]).has(pathname);
  const isAdaptiveWorkspaceRoute =
    pathname === "/markets/heatmaps" ||
    pathname === "/markets/screener" ||
    pathname.startsWith("/news/") ||
    (pathname.startsWith("/markets/") &&
      !["/markets/forex", "/markets/commodities"].includes(pathname));

  const isWorkspaceRoute =
    isAlwaysWorkspaceRoute ||
    ((loading || Boolean(user)) &&
      (isHelpRoute || isLegacyWorkspaceRoute || isAdaptiveWorkspaceRoute));

  if (isWorkspaceRoute) return <>{children}</>;

  const isAuthRoute = ["/login", "/register", "/forgot-password"].includes(pathname);

  return (
    <div
      className={isAuthRoute ? "public-page-viewport public-page-viewport--full" : "public-page-viewport"}
      data-public-page-scroll
    >
      {children}
    </div>
  );
}
