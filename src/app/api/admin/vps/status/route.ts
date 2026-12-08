import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const present = (key: string) => Boolean(process.env[key]?.trim());

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    const snapshot = await db.doc("systemSettings/vpsCatalog").get();
    const catalog = snapshot.exists ? snapshot.data() || {} : {};
    const checks = [
      { id: "provider-enabled", name: "VPS provider activation", ready: process.env.VPS_PROVIDER_ENABLED === "true" && process.env.VPS_PROVIDER_ADAPTER_READY === "true", required: true, detail: "Both VPS_PROVIDER_ENABLED and VPS_PROVIDER_ADAPTER_READY must be set only after staging provisioning, metrics, stop/start and deletion tests pass." },
      { id: "provider-adapter", name: "Provider adapter implementation", ready: process.env.VPS_PROVIDER_ADAPTER_READY === "true", required: true, detail: "The adapter for the confirmed hypervisor must be implemented and its integration tests must pass before activation." },
      { id: "provider-url", name: "Private provider API endpoint", ready: present("VPS_PROVIDER_BASE_URL"), required: true, detail: "Server-only HTTPS endpoint. Do not expose the hypervisor management interface directly to the public internet." },
      { id: "provider-token-id", name: "Provider API token identity", ready: present("VPS_PROVIDER_TOKEN_ID"), required: true, detail: "Use a dedicated least-privilege service identity, not a personal administrator account." },
      { id: "provider-token-secret", name: "Provider API token secret", ready: present("VPS_PROVIDER_TOKEN_SECRET"), required: true, detail: "Secret presence only is checked; its value is never returned to the browser." },
      { id: "provider-type", name: "Provider adapter type", ready: present("VPS_PROVIDER_TYPE"), required: true, detail: "Choose the adapter matching the installed hypervisor or hosting control plane." },
      { id: "catalog", name: "Enabled plans, locations and OS images", ready: catalog.enabled === true && Array.isArray(catalog.plans) && catalog.plans.some((x: any) => x.enabled) && Array.isArray(catalog.locations) && catalog.locations.some((x: any) => x.enabled) && Array.isArray(catalog.operatingSystems) && catalog.operatingSystems.some((x: any) => x.enabled), required: true, detail: "Publish only physical locations, templates and prices verified against actual server capacity." },
      { id: "billing", name: "Trusted payment and recurring billing", ready: false, required: true, detail: "Payment settlement, idempotent invoices and renewal processing must be connected and tested before VPS sales are enabled." },
      { id: "usage", name: "Provider usage telemetry", ready: false, required: true, detail: "Usage must come from the hypervisor/API and be stored with timestamps; never display estimated or browser-generated metrics." },
    ];
    return NextResponse.json({ checks, configured: checks.every(item => !item.required || item.ready), generatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin VPS status]", error);
    return NextResponse.json({ error: "Could not check VPS infrastructure readiness." }, { status: 503 });
  }
}
