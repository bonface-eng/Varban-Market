import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };
const keys = ["notifications", "geolocation", "camera", "microphone"] as const;
function invalid(error: unknown) {
  if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: noStore });
  console.error("[Security preferences] Request failed", error instanceof Error ? error.message : "Unknown error");
  return NextResponse.json({ error: "Device preferences are temporarily unavailable." }, { status: 500, headers: noStore });
}
function deviceId(value: unknown): value is string { return typeof value === "string" && /^[A-Za-z0-9_-]{12,96}$/.test(value); }

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const id = req.nextUrl.searchParams.get("deviceId");
    if (!deviceId(id)) return NextResponse.json({ error: "A valid device identifier is required." }, { status: 400, headers: noStore });
    const db = createUserServerClient(user.idToken);
    const [{ data: saved, error }, { data: profile, error: profileError }] = await Promise.all([
      db.from("security_device_preferences").select("preferences,browser_permissions,created_at,updated_at").eq("user_id", user.uid).eq("device_id", id).maybeSingle(),
      db.from("profiles").select("role").eq("id", user.uid).maybeSingle(),
    ]);
    if (error) throw error;
    if (profileError) throw profileError;
    return NextResponse.json({ preferences: saved?.preferences || null, browserPermissions: saved?.browser_permissions || null, createdAt: saved?.created_at || null, updatedAt: saved?.updated_at || null, role: profile?.role || "Trader" }, { headers: noStore });
  } catch (error) { return invalid(error); }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    if (!body || !deviceId(body.deviceId) || !body.preferences || typeof body.preferences !== "object" || !body.browserPermissions || typeof body.browserPermissions !== "object") {
      return NextResponse.json({ error: "Device preferences are invalid." }, { status: 400, headers: noStore });
    }
    const preferences = Object.fromEntries(keys.map(key => [key, body.preferences[key] === true]));
    const browserPermissions = Object.fromEntries(keys.map(key => [key, ["granted", "denied", "prompt", "unsupported", "unknown"].includes(body.browserPermissions[key]) ? body.browserPermissions[key] : "unknown"]));
    const db = createUserServerClient(user.idToken);
    const { data, error } = await db.from("security_device_preferences").upsert({ user_id: user.uid, device_id: body.deviceId, preferences, browser_permissions: browserPermissions, updated_at: new Date().toISOString() }, { onConflict: "user_id,device_id" }).select("preferences,browser_permissions,created_at,updated_at").single();
    if (error) throw error;
    return NextResponse.json({ preferences: data.preferences, browserPermissions: data.browser_permissions, createdAt: data.created_at, updatedAt: data.updated_at }, { headers: noStore });
  } catch (error) { return invalid(error); }
}
