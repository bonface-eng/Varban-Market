import { NextRequest, NextResponse } from "next/server";
import { createUserServerClient } from "@/lib/supabase/user-server";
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
function sessionId(value: unknown) {
  const id = safeText(value, 96);
  if (!/^[a-zA-Z0-9_-]{12,96}$/.test(id)) throw new Error("INVALID_SESSION_ID");
  return id;
}
function unavailable() {
  return NextResponse.json({ error: "Device security is temporarily unavailable. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
}

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const db = createUserServerClient(user.idToken);
    const { data, error } = await db.from("security_device_sessions")
      .select("session_id,device_name,os,browser,ip,location,precise_location,location_source,timezone,last_active,is_trusted_device,is_trusted_location,trusted_location_label")
      .eq("user_id", user.uid).order("last_active", { ascending: false }).limit(25);
    if (error) throw error;
    const sessions = (data || []).map(row => ({
      id: row.session_id, deviceName: row.device_name, os: row.os, browser: row.browser,
      ip: row.ip, location: row.location, preciseLocation: row.precise_location,
      locationSource: row.location_source, timezone: row.timezone,
      lastActive: row.last_active, isTrustedDevice: row.is_trusted_device,
      isTrustedLocation: row.is_trusted_location, trustedLocationLabel: row.trusted_location_label,
    }));
    return NextResponse.json({ sessions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    console.error("[Account security sessions] GET failed", error instanceof Error ? error.message : "Unknown error");
    return unavailable();
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "A valid request body is required." }, { status: 400 });
    const id = sessionId(body.sessionId);
    const db = createUserServerClient(user.idToken);

    if (body.action === "register") {
      const agent = safeText(req.headers.get("user-agent"), 500);
      const parsed = deviceFromAgent(agent);
      const ip = requestIp(req);
      const location = ipLocation(req);
      const coords = body.location && Number.isFinite(body.location.latitude) && Number.isFinite(body.location.longitude)
        && Math.abs(body.location.latitude) <= 90 && Math.abs(body.location.longitude) <= 180
        ? { latitude: Number(body.location.latitude.toFixed(3)), longitude: Number(body.location.longitude.toFixed(3)), accuracy: Math.min(100000, Math.max(0, Number(body.location.accuracy) || 0)) }
        : null;
      const { data: existing, error: readError } = await db.from("security_device_sessions")
        .select("precise_location,location_source,is_trusted_device,is_trusted_location,trusted_location_label")
        .eq("user_id", user.uid).eq("session_id", id).maybeSingle();
      if (readError) throw readError;
      const { error } = await db.from("security_device_sessions").upsert({
        user_id: user.uid, session_id: id, device_name: parsed.deviceName, os: parsed.os,
        browser: parsed.browser, user_agent: agent, ip, location,
        precise_location: coords || existing?.precise_location || null,
        location_source: coords ? "device-permission" : existing?.location_source || (location.label !== "Location unavailable" ? "ip-estimate" : "unknown"),
        timezone: safeText(body.timezone, 80), language: safeText(body.language, 40),
        last_active: new Date().toISOString(),
        is_trusted_device: existing?.is_trusted_device ?? false,
        is_trusted_location: existing?.is_trusted_location ?? false,
        trusted_location_label: existing?.trusted_location_label || null,
      }, { onConflict: "user_id,session_id" });
      if (error) throw error;
      return NextResponse.json({ ok: true, sessionId: id, device: { ...parsed, ip, location, preciseLocation: coords } });
    }

    if (body.action === "trust-device" || body.action === "trust-location") {
      const field = body.action === "trust-device" ? "is_trusted_device" : "is_trusted_location";
      const changes: Record<string, unknown> = { [field]: body.value === true };
      if (body.action === "trust-location") {
        changes.trusted_location_label = body.value === true ? safeText(body.locationLabel, 180) || "Saved location" : null;
      }
      const { data, error } = await db.from("security_device_sessions").update(changes)
        .eq("user_id", user.uid).eq("session_id", id).select("session_id").maybeSingle();
      if (error) throw error;
      if (!data) return NextResponse.json({ error: "This device record could not be found." }, { status: 404 });
      return NextResponse.json({ ok: true, [field === "is_trusted_device" ? "isTrustedDevice" : "isTrustedLocation"]: body.value === true });
    }

    if (body.action === "remove-device") {
      const { data, error } = await db.from("security_device_sessions").delete()
        .eq("user_id", user.uid).eq("session_id", id).select("session_id").maybeSingle();
      if (error) throw error;
      if (!data) return NextResponse.json({ error: "This device record could not be found." }, { status: 404 });
      return NextResponse.json({ ok: true, removedRecordOnly: true });
    }
    return NextResponse.json({ error: "Unsupported security action." }, { status: 400 });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    if (error instanceof Error && error.message === "INVALID_SESSION_ID") return NextResponse.json({ error: "A valid device session is required." }, { status: 400 });
    console.error("[Account security sessions] POST failed", error instanceof Error ? error.message : "Unknown error");
    return unavailable();
  }
}
