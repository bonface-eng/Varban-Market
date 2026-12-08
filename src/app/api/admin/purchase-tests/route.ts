import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { AUTOMATION_TEMPLATES } from "@/app/lib/automations/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Check = { id: string; label: string; passed: boolean; detail: string; blocking?: boolean };

const result = (checks: Check[], summary: string) => ({
  ok: checks.every(check => check.passed || check.blocking === false),
  summary,
  checks,
  mode: "dry_run",
  sideEffects: false,
  generatedAt: new Date().toISOString(),
});

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const db = getAdminFirestore();
    const [vpsSnap, automationSnap] = await Promise.all([
      db.doc("systemSettings/vpsCatalog").get(),
      db.doc("systemSettings/automationPricing").get(),
    ]);
    const vps = vpsSnap.data() || {};
    const automation = automationSnap.data() || {};
    const prices = automation.prices && typeof automation.prices === "object" ? automation.prices : {};
    return NextResponse.json({
      vps: {
        enabled: vps.enabled === true,
        plans: (Array.isArray(vps.plans) ? vps.plans : []).filter((item: any) => item?.enabled === true).map((item: any) => ({ id: String(item.id || ""), name: String(item.name || ""), priceUsd: Number(item.priceUsd), billingInterval: item.billingInterval === "yearly" ? "yearly" : "monthly" })).filter((item: any) => item.id && Number.isFinite(item.priceUsd) && item.priceUsd > 0),
        locations: (Array.isArray(vps.locations) ? vps.locations : []).filter((item: any) => item?.enabled === true).map((item: any) => ({ id: String(item.id || ""), name: String(item.name || ""), country: String(item.country || "") })).filter((item: any) => item.id),
        operatingSystems: (Array.isArray(vps.operatingSystems) ? vps.operatingSystems : []).filter((item: any) => item?.enabled === true).map((item: any) => ({ id: String(item.id || ""), name: String(item.name || "") })).filter((item: any) => item.id),
      },
      automations: {
        enabled: automation.enabled === true,
        templates: AUTOMATION_TEMPLATES.map(item => ({ id: item.id, name: item.name, enabled: prices[item.id]?.enabled === true, priceUsd: Number(prices[item.id]?.priceUsd || 0) })),
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin purchase tests config]", error);
    return NextResponse.json({ error: "Purchase test configuration could not be loaded." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    if (!body || !["vps", "automation"].includes(body.kind)) {
      return NextResponse.json({ error: "Select a supported purchase flow." }, { status: 400 });
    }
    const db = getAdminFirestore();

    if (body.kind === "automation") {
      const template = AUTOMATION_TEMPLATES.find(item => item.id === body.templateId);
      if (!template) return NextResponse.json({ error: "Select a valid automation strategy." }, { status: 400 });
      const [pricingSnap] = await Promise.all([db.doc("systemSettings/automationPricing").get()]);
      const config = pricingSnap.data() || {};
      const price = config.prices?.[template.id] || {};
      const priceUsd = Number(price.priceUsd);
      const simulatedBalance = Number(body.simulatedBalance);
      const validPrice = Number.isFinite(priceUsd) && priceUsd >= 0 && priceUsd <= 1000 && Math.round(priceUsd * 100) === priceUsd * 100;
      const listed = config.enabled === true && price.enabled === true;
      const balanceValid = Number.isFinite(simulatedBalance) && simulatedBalance >= 0 && simulatedBalance <= 100000000;
      const enoughFunds = balanceValid && validPrice && simulatedBalance >= priceUsd;
      const checks: Check[] = [
        { id: "template", label: "Strategy exists in server catalogue", passed: true, detail: template.name },
        { id: "paywall", label: "Marketplace paywall is enabled", passed: config.enabled === true, detail: config.enabled === true ? "Global automation paywall is enabled." : "Global automation paywall is disabled." },
        { id: "listing", label: "Strategy is listed for sale", passed: price.enabled === true, detail: price.enabled === true ? "Strategy is marked available." : "Strategy is not currently available for purchase." },
        { id: "price", label: "Server price is valid", passed: validPrice, detail: validPrice ? "USD " + priceUsd.toFixed(2) : "Price is missing or outside the permitted range." },
        { id: "balance", label: "Simulated wallet can cover the price", passed: enoughFunds, detail: balanceValid ? "Simulated balance USD " + simulatedBalance.toFixed(2) + (enoughFunds ? " is sufficient." : " is insufficient.") : "Enter a valid non-negative simulated balance." },
      ];
      const eligible = listed && validPrice && enoughFunds;
      return NextResponse.json(result(checks, eligible ? "Dry-run passed: the purchase would be eligible, but no wallet or entitlement was changed." : "Dry-run completed: the purchase would be rejected by one or more server-side purchase checks."));
    }

    const vpsSnap = await db.doc("systemSettings/vpsCatalog").get();
    const catalog = vpsSnap.data() || {};
    const plan = (Array.isArray(catalog.plans) ? catalog.plans : []).find((item: any) => item?.id === body.planId && item.enabled === true);
    const location = (Array.isArray(catalog.locations) ? catalog.locations : []).find((item: any) => item?.id === body.locationId && item.enabled === true);
    const os = (Array.isArray(catalog.operatingSystems) ? catalog.operatingSystems : []).find((item: any) => item?.id === body.operatingSystemId && item.enabled === true);
    const providerReady = process.env.VPS_PROVIDER_ENABLED === "true" && process.env.VPS_PROVIDER_ADAPTER_READY === "true" && Boolean(process.env.VPS_PROVIDER_BASE_URL && process.env.VPS_PROVIDER_TOKEN_ID && process.env.VPS_PROVIDER_TOKEN_SECRET && process.env.VPS_PROVIDER_TYPE);
    const paymentReady = false;
    const checks: Check[] = [
      { id: "catalog", label: "VPS catalogue is enabled", passed: catalog.enabled === true, detail: catalog.enabled === true ? "Catalogue master switch is on." : "VPS catalogue master switch is off." },
      { id: "plan", label: "Selected plan is enabled", passed: Boolean(plan), detail: plan ? String(plan.name || plan.id) + " · USD " + Number(plan.priceUsd).toFixed(2) + " per " + (plan.billingInterval || "month") : "Plan is missing or disabled." },
      { id: "location", label: "Selected location is enabled", passed: Boolean(location), detail: location ? String(location.name || location.id) : "Location is missing or disabled." },
      { id: "os", label: "Selected operating system is enabled", passed: Boolean(os), detail: os ? String(os.name || os.id) : "Operating system is missing or disabled." },
      { id: "provider", label: "Provider integration is ready", passed: providerReady, detail: providerReady ? "Required provider settings are present." : "Provider activation, adapter and server-only connection settings are not all ready." },
      { id: "payment", label: "Trusted payment settlement and recurring billing", passed: paymentReady, blocking: false, detail: "Not released. This is an expected checkout block; no payment attempt will be made." },
      { id: "provisioning", label: "Server provisioning remains safely gated", passed: !providerReady || !paymentReady, detail: "No provider create call or server provisioning is performed by this diagnostic." },
    ];
    return NextResponse.json(result(checks, "VPS purchase path tested in dry-run mode. Checkout remains blocked until trusted payment, recurring billing and usage telemetry are released."));
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin purchase dry run]", error);
    return NextResponse.json({ error: "Purchase diagnostics could not be completed." }, { status: 503 });
  }
}
