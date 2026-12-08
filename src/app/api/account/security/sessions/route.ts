import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeText(value: unknown, max = 160): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function deviceFromAgent(agent: string) {
  const os = /Windows NT/i.test(agent) ? "Windows" : /Mac OS X/i.test(agent) ? "macOS" : /Android/i.test(agent) ? "Android" : /iPhone|iPad|iPod/i.test(agent) ? "iOS" : /Linux/i.test(agent) ? "Linux" : "Unknown device";
  const browser = /Edg\//i.test(agent) ? "Edge" : /Firefox\//i.test(agent) ? "Firefox" : /Chrome\//i.test(agent) ? "Chrome" : /Safari\//i.test(agent) && !/Chrome\//i.test(agent) ? "Safari" : "Browser";
  const form = /iPhone|Android.*Mobile|Mobile/i.test(agent) ? "Phone" : /iPad|Tablet/i.test(agent) ? "Tablet" : "Computer";
  return { os, browser, deviceName: `${form} · ${os}` };
}
function requestIp(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return req.headers.get("x-real-ip") || req.headers.get("x-vercel-forwarded-for") || req.headers.get("cf-connecting-ip") || forwarded || "Unavailable";
}
function ipLocation(req: NextRequest) {
  const city = safeText(req.headers.get("x-vercel-ip-city") || req.headers.get("cf-ipcity"), 80);
  const region = safeText(req.headers.get("x-vercel-ip-country-region"), 80);
  const country = safeText(req.headers.get("x-vercel-ip-country") || req.headers.get("cf-ipcountry"), 80);
  return { city, region, country, label: [city, region, country].filter(Boolean).join(", ") || "Location unavailable" };
}

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const db = getAdminFirestore();
    const snapshot = await db.collection("users").doc(user.uid).collection("sessions").limit(50).get();
    const sessions = snapshot.docs.map(item => ({ id: item.id, ...item.data(), lastActive: item.data().lastActive?.toDate?.()?.toISOString?.() || null }))
      .sort((a, b) => Date.parse(b.lastActive || "") - Date.parse(a.lastActive || ""))
      .slice(0, 25);
    return NextResponse.json({ sessions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Account security sessions] GET failed", error);
    return NextResponse.json({ error: "Device security records are temporarily unavailable. Please try again later." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => ({}));
    const action = safeText(body.action, 32);
    const sessionId = safeText(body.sessionId, 96);
    if (!/^[a-zA-Z0-9_-]{12,96}$/.test(sessionId)) {
      return NextResponse.json({ error: "A valid device session is required." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const ref = db.collection("users").doc(user.uid).collection("sessions").doc(sessionId);

    if (action === "register") {
      const agent = safeText(req.headers.get("user-agent"), 500);
      const parsed = deviceFromAgent(agent);
      const ip = requestIp(req);
      const networkLocation = ipLocation(req);
      const coords = body.location && Number.isFinite(body.location.latitude) && Number.isFinite(body.location.longitude)
        && Math.abs(body.location.latitude) <= 90 && Math.abs(body.location.longitude) <= 180
        ? { latitude: Number(body.location.latitude.toFixed(3)), longitude: Number(body.location.longitude.toFixed(3)), accuracy: Math.min(100000, Math.max(0, Number(body.location.accuracy) || 0)) }
        : null;
      const existingSession = await ref.get();
      const existingData = existingSession.data() || {};
      await ref.set({
        uid: user.uid,
        deviceName: parsed.deviceName,
        os: parsed.os,
        browser: parsed.browser,
        userAgent: agent,
        ip,
        location: networkLocation,
        preciseLocation: coords || existingData.preciseLocation || null,
        locationSource: coords ? "device-permission" : existingData.locationSource || (networkLocation.label !== "Location unavailable" ? "ip-estimate" : "unknown"),
        timezone: safeText(body.timezone, 80),
        language: safeText(body.language, 40),
        ...(existingSession.exists ? {} : { firstSeen: FieldValue.serverTimestamp() }),
        lastActive: FieldValue.serverTimestamp(),
        lastSeenAt: new Date().toISOString(),
        isCurrent: true,
        ...(existingSession.exists ? {} : { isTrustedDevice: false, isTrustedLocation: false }),
      }, { merge: true });
      return NextResponse.json({ ok: true, sessionId, device: { ...parsed, ip, location: networkLocation, preciseLocation: coords } });
    }

    if (action === "trust-device" || action === "trust-location") {
      const existing = await ref.get();
      if (!existing.exists) return NextResponse.json({ error: "This device record could not be found." }, { status: 404 });
      const field = action === "trust-device" ? "isTrustedDevice" : "isTrustedLocation";
      const value = body.value === true;
      const update: Record<string, unknown> = { [field]: value, trustUpdatedAt: FieldValue.serverTimestamp() };
      if (action === "trust-location" && value) {
        const current = existing.data()?.location || {};
        update.trustedLocationLabel = safeText(body.locationLabel, 180) || current.label || "Saved location";
      }
      if (action === "trust-location" && !value) update.trustedLocationLabel = FieldValue.delete();
      await ref.set(update, { merge: true });
      return NextResponse.json({ ok: true, [field]: value });
    }

    if (action === "remove-device") {
      await ref.delete();
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unsupported security action." }, { status: 400 });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Account security sessions] POST failed", error);
    return NextResponse.json({ error: "Could not update device security. Please try again." }, { status: 503 });
  }
}
