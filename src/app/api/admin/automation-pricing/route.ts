import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { AUTOMATION_TEMPLATES } from "@/app/lib/automations/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const pricingRefPath = "systemSettings/automationPricing";

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const snapshot = await getAdminFirestore().doc(pricingRefPath).get();
    const config = snapshot.data() || {};
    const prices = config.prices && typeof config.prices === "object" ? config.prices : {};
    return NextResponse.json({
      enabled: config.enabled === true,
      currency: "USD",
      billing: "one_time_per_strategy",
      templates: AUTOMATION_TEMPLATES.map(template => ({
        id: template.id, name: template.name, category: template.category,
        markets: template.markets,
        enabled: prices[template.id]?.enabled === true,
        priceUsd: Number(prices[template.id]?.priceUsd || 0),
      })),
      updatedAt: config.updatedAt || null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin automation pricing]", error);
    return NextResponse.json({ error: "Automation pricing could not be loaded." }, { status: 503 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body.enabled !== "boolean" || !Array.isArray(body.templates) || body.templates.length !== AUTOMATION_TEMPLATES.length) {
      return NextResponse.json({ error: "Submit the complete automation pricing catalogue." }, { status: 400 });
    }
    const allowed = new Set(AUTOMATION_TEMPLATES.map(item => item.id));
    const prices: Record<string, { enabled: boolean; priceUsd: number }> = {};
    for (const item of body.templates) {
      if (!item || typeof item.id !== "string" || !allowed.has(item.id) || typeof item.enabled !== "boolean") {
        return NextResponse.json({ error: "An automation pricing entry is invalid." }, { status: 400 });
      }
      const priceUsd = Number(item.priceUsd);
      if (!Number.isFinite(priceUsd) || priceUsd < 0 || priceUsd > 1000 || Math.round(priceUsd * 100) !== priceUsd * 100) {
        return NextResponse.json({ error: "Prices must be between USD 0 and USD 1,000 with up to two decimal places." }, { status: 400 });
      }
      if (prices[item.id]) return NextResponse.json({ error: "Duplicate automation pricing entry." }, { status: 400 });
      prices[item.id] = { enabled: item.enabled, priceUsd };
    }
    if (Object.keys(prices).length !== AUTOMATION_TEMPLATES.length) {
      return NextResponse.json({ error: "Every automation strategy must have a pricing entry." }, { status: 400 });
    }
    const now = Date.now();
    await getAdminFirestore().doc(pricingRefPath).set({
      enabled: body.enabled,
      currency: "USD",
      billing: "one_time_per_strategy",
      prices,
      updatedAt: now,
      updatedBy: admin.uid,
    });
    return NextResponse.json({ ok: true, updatedAt: now }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin automation pricing save]", error);
    return NextResponse.json({ error: "Automation pricing could not be saved." }, { status: 503 });
  }
}
