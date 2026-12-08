import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serialize(value: any): any {
  if (value?.toDate && typeof value.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serialize(item)]));
  return value;
}
function safeDocs(snapshot: any, fields: string[]) {
  return snapshot.docs.map((doc: any) => {
    const data = serialize(doc.data()) || {};
    const safe = Object.fromEntries(fields.filter(key => Object.prototype.hasOwnProperty.call(data, key)).map(key => [key, data[key]]));
    return { ...safe, id: doc.id };
  });
}

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const db = getAdminFirestore();
    const userRef = db.collection("users").doc(user.uid);
    const [catalogSnap, billingSnap, instancesSnap, invoicesSnap, usageSnap] = await Promise.all([
      db.doc("systemSettings/vpsCatalog").get(),
      userRef.collection("vpsBilling").doc("current").get(),
      userRef.collection("vpsInstances").limit(50).get(),
      userRef.collection("vpsInvoices").limit(100).get(),
      userRef.collection("vpsUsage").limit(500).get(),
    ]);
    const catalog = catalogSnap.exists ? catalogSnap.data() || {} : {};
    const plans = Array.isArray(catalog.plans) ? catalog.plans.filter((plan: any) => plan && plan.enabled === true).map((plan: any) => ({
      id: String(plan.id || ""), name: String(plan.name || ""), priceUsd: Number(plan.priceUsd),
      vcpu: Number(plan.vcpu), ramGb: Number(plan.ramGb), storageGb: Number(plan.storageGb),
      billingInterval: plan.billingInterval === "yearly" ? "yearly" : "monthly",
    })).filter((plan: any) => plan.id && plan.name && Number.isFinite(plan.priceUsd) && plan.priceUsd > 0) : [];
    const locations = Array.isArray(catalog.locations) ? catalog.locations.filter((location: any) => location && location.enabled === true).map((location: any) => ({
      id: String(location.id || ""), name: String(location.name || ""), country: String(location.country || ""),
      countryCode: String(location.countryCode || "").toUpperCase(), region: String(location.region || ""),
    })).filter((location: any) => location.id && location.name && location.countryCode.length === 2) : [];
    const operatingSystems = Array.isArray(catalog.operatingSystems) ? catalog.operatingSystems.filter((os: any) => os && os.enabled === true).map((os: any) => ({
      id: String(os.id || ""), name: String(os.name || ""), family: String(os.family || ""),
    })).filter((os: any) => os.id && os.name) : [];
    const usage = safeDocs(usageSnap, ["instanceId", "instanceName", "recordedAt", "cpuPercent", "memoryUsedMb", "diskUsedGb", "bandwidthGb"]).sort((a, b) => String(b.recordedAt || "").localeCompare(String(a.recordedAt || "")));
    return NextResponse.json({
      configured: catalog.enabled === true && plans.length > 0 && locations.length > 0 && operatingSystems.length > 0,
      catalog: { currency: "USD", plans, locations, operatingSystems },
      billing: billingSnap.exists ? (() => { const value = serialize(billingSnap.data()) || {}; return Object.fromEntries(["cycleStart", "cycleEnd", "nextInvoiceAt", "amountDueUsd", "status", "paymentMethod", "currency"].filter(key => Object.prototype.hasOwnProperty.call(value, key)).map(key => [key, value[key]])); })() : null,
      instances: safeDocs(instancesSnap, ["name", "status", "planId", "locationId", "osName", "ipv4", "createdAt", "expiresAt", "lastStatusAt"]),
      invoices: safeDocs(invoicesSnap, ["invoiceNumber", "issuedAt", "dueAt", "totalUsd", "status", "currency", "paidAt"]).sort((a, b) => String(b.issuedAt || "").localeCompare(String(a.issuedAt || ""))),
      usage,
      provider: { configured: process.env.VPS_PROVIDER_ENABLED === "true" && process.env.VPS_PROVIDER_ADAPTER_READY === "true" && Boolean(process.env.VPS_PROVIDER_BASE_URL && process.env.VPS_PROVIDER_TOKEN_ID && process.env.VPS_PROVIDER_TOKEN_SECRET) },
      generatedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[VPS overview]", error);
    return NextResponse.json({ error: "VPS information is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
