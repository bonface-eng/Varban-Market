import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { ageFromDate, MIN_AGE_YEARS } from "@/app/lib/profile-completion";
import { ensureDemoAccountProvisioned } from "@/app/lib/server/demo-provisioning";
import { backendFailure } from "@/lib/supabase/api-error";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };
const PROFILE_COLUMNS = "id,email,full_name,first_name,last_name,phone,country,photo_url,role,verification_status,account_type,profile_completed,phone_verified,profile_data,investor_data,created_at,updated_at";

function profileResponse(row: any) {
  const stored = row.profile_data && typeof row.profile_data === "object" ? row.profile_data : {};
  const profile = {
    ...stored,
    firstName: row.first_name || stored.firstName || "",
    lastName: row.last_name || stored.lastName || "",
    fullName: row.full_name || stored.fullName || "",
    phone: row.phone || stored.phone || "",
    country: row.country || stored.country || "",
    profileCompleted: row.profile_completed === true,
  };
  return {
    id: row.id, email: row.email, role: row.role, verificationStatus: row.verification_status,
    accountType: row.account_type, profile, investor: row.investor_data || {},
    status: { phoneVerified: row.phone_verified === true },
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

async function ensureProfile(uid: string, email: string) {
  const db = createAdminClient();
  const { data, error } = await db.from("profiles").select(PROFILE_COLUMNS).eq("id", uid).maybeSingle();
  if (error) throw error;
  if (data) {
    await ensureDemoAccountProvisioned({ uid, email });
    return { db, row: data };
  }
  const now = new Date().toISOString();
  const { data: created, error: createError } = await db.from("profiles").upsert({
    id: uid, email: email || null, full_name: "", first_name: "", last_name: "", phone: null,
    country: null, photo_url: null, role: "Trader", balance: 0, equity: 0,
    verification_status: "Not Verified", account_type: "personal", company_name: null,
    referred_by: null, referral_code: null, legal_acceptance: {}, profile_completed: false,
    profile_data: {}, investor_data: {}, phone_verified: false, created_at: now, updated_at: now,
  }, { onConflict: "id" }).select(PROFILE_COLUMNS).single();
  if (createError) throw createError;
  await ensureDemoAccountProvisioned({ uid, email });
  return { db, row: created };
}

function text(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function failure(error: unknown) {
  if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status, headers: noStore });
  const result = backendFailure(error, "Account profile");
  return NextResponse.json(result.body, { status: result.status, headers: noStore });
}

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const { row } = await ensureProfile(user.uid, user.email);
    return NextResponse.json(profileResponse(row), { headers: noStore });
  } catch (error) { return failure(error); }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const body = await req.json().catch(() => null);
    if (!body?.profile || typeof body.profile !== "object" || !body.investor || typeof body.investor !== "object") {
      return NextResponse.json({ error: "A valid profile and investor record are required." }, { status: 400, headers: noStore });
    }
    const p = body.profile;
    const investor = body.investor;
    const firstName = text(p.firstName, 80);
    const lastName = text(p.lastName, 80);
    const phone = text(p.phone, 32);
    const country = text(p.country, 80);
    const dateOfBirth = text(p.dateOfBirth, 10);
    const addressLine1 = text(p.addressLine1, 180);
    const addressLine2 = text(p.addressLine2, 180);
    const city = text(p.city, 100);
    const state = text(p.state, 100);
    const zipCode = text(p.zipCode, 24);
    const fullName = `${firstName} ${lastName}`.trim();
    const age = ageFromDate(dateOfBirth);
    if (!firstName || !lastName || !/^\+[1-9]\d{7,14}(?:\s.*)?$/.test(phone) || !country || age === null || age < MIN_AGE_YEARS) {
      return NextResponse.json({ error: `Enter a valid name, international phone, country, and date of birth. Account holders must be at least ${MIN_AGE_YEARS}.` }, { status: 400, headers: noStore });
    }
    const { db, row: existing } = await ensureProfile(user.uid, user.email);
    const now = new Date().toISOString();
    const profileData = {
      firstName, lastName, fullName, dateOfBirth, phone, country, addressLine1, addressLine2,
      city, state, zipCode, profileCompleted: true, completedAt: now,
    };
    const investorData = Object.fromEntries([
      "accountPurpose", "originFunds", "netWorth", "annualIncome", "tradeForecast", "education", "employmentStatus", "sourceWealth",
    ].map(key => [key, text(investor[key], 240)]));
    const phoneChanged = text(existing.phone, 32) !== phone;
    const { data, error } = await db.from("profiles").update({
      email: user.email || existing.email, full_name: fullName, first_name: firstName, last_name: lastName,
      phone, country, profile_data: profileData, investor_data: investorData, profile_completed: true,
      ...(phoneChanged ? { phone_verified: false, phone_verified_at: null } : {}), updated_at: now,
    }).eq("id", user.uid).select(PROFILE_COLUMNS).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Your account profile could not be saved." }, { status: 404, headers: noStore });
    const response = profileResponse(data);
    return NextResponse.json({ ok: true, ...response }, { headers: noStore });
  } catch (error) { return failure(error); }
}
