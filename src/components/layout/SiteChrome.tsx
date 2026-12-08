"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useUser } from "@/firebase";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

/**
 * Public site chrome is retained for visitors. The authenticated Help Centre
 * uses the workspace shell instead, avoiding stacked public and client nav.
 */
export default function SiteChrome({ position }: { position: "header" | "footer" }) {
  const pathname = usePathname();
  const { user, loading } = useUser();
  const isHelpRoute = pathname === "/help" || pathname?.startsWith("/help/");
  const isAlwaysWorkspaceRoute = pathname?.startsWith("/client") || pathname?.startsWith("/admin") || pathname === "/sign-in-success";
  const isLegacyWorkspaceRoute = new Set([
    "/dashboard", "/terminal", "/bots", "/automations", "/account",
    "/orders", "/history", "/referral", "/calendar", "/positions",
    "/portfolio", "/wallet", "/watchlist", "/news",
  ]).has(pathname || "");
  const isAdaptiveWorkspaceRoute =
    pathname === "/markets/heatmaps" ||
    pathname === "/markets/screener" ||
    pathname?.startsWith("/news/") ||
    pathname?.startsWith("/markets/");

  const shouldShowPublicChrome =
    !isAlwaysWorkspaceRoute &&
    !((loading || user) && (isHelpRoute || isLegacyWorkspaceRoute || isAdaptiveWorkspaceRoute));

  useEffect(() => {
    if (position !== "header") return;
    const root = document.documentElement;
    if (shouldShowPublicChrome) root.setAttribute("data-public-scrollbar", "true");
    else root.removeAttribute("data-public-scrollbar");
    return () => root.removeAttribute("data-public-scrollbar");
  }, [position, shouldShowPublicChrome]);

  // The root layout owns public chrome. Authenticated workspace pages render
  // their own shell, so never stack the public navbar/footer above or below it.
  if (isAlwaysWorkspaceRoute) return null;
  if (loading && (isHelpRoute || isLegacyWorkspaceRoute || isAdaptiveWorkspaceRoute)) return null;
  if (user && (isHelpRoute || isLegacyWorkspaceRoute || isAdaptiveWorkspaceRoute)) return null;

  if (position === "header") return <Navbar />;
  return <Footer />;
}
