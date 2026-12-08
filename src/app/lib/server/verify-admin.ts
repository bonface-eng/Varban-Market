import { NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { hasValidAdminPinSession } from "@/app/lib/server/admin-pin";
import { createAdminDocument } from "@/app/lib/server/firestore-admin-rest";

/**
 * @fileOverview Server-side admin verification for API routes.
 *
 * The caller sends a Supabase access token as `Authorization: Bearer <token>`.
 * Supabase Auth validates the signature and expiry. Admin authority is read
 * from the server-only Supabase profile client, never from client input.
 * No client-supplied field is ever trusted.
 */

const SUPER_ADMIN_EMAILS = ["macos8388@gmail.com", "gmaina424@gmail.com", "sokkosasa@gmail.com", "bonfacewana3072@gmail.com"];

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
  isAdmin: boolean;
}

/** Validate the caller's Supabase access token; verified email is required except for explicit onboarding calls. */
export async function verifyUser(req: NextRequest, options: { allowUnverified?: boolean } = {}): Promise<VerifiedUser> {
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new AuthError("Authentication required.", 401);
  const idToken = match[1];
  const { url, publishableKey } = getSupabasePublicConfig();
  const supabase = createSupabaseClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  let account;
  try {
    const { data, error } = await supabase.auth.getUser(idToken);
    if (error) {
      if ([401, 403].includes(error.status || 0) || /invalid|expired|jwt/i.test(`${error.code || ""} ${error.message || ""}`)) {
        throw new AuthError("Your session has expired. Sign in again.", 401);
      }
      throw new AuthError("Could not verify your session right now. Please try again.", 503);
    }
    if (!data.user) throw new AuthError("Your session has expired. Sign in again.", 401);
    account = data.user;
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError("Could not verify your session right now. Please try again.", 503);
  }
  const emailVerified = Boolean(account.email_confirmed_at);
  if (!emailVerified && options.allowUnverified !== true) {
    throw new AuthError("Verify your email address before using this service.", 403);
  }

  return {
    uid: account.id,
    email: String(account.email || "").toLowerCase(),
    emailVerified,
    idToken,
    isAdmin: false,
  };
}

/** Validate the token AND confirm administrator authority. */
async function recordRejectedAdminAccess(req: NextRequest, error: AuthError) {
  try {
    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    await createAdminDocument("adminLogs", {
      category: "security",
      eventSource: "admin_api",
      timestamp: new Date(),
      actionType: error.status === 403 ? "admin_access_denied" : "admin_authentication_failed",
      severity: error.status === 403 ? "high" : "warning",
      status: "blocked",
      description: error.status === 403
        ? "A request to a protected administrator endpoint was denied because the account lacks administrator authority."
        : "A request to a protected administrator endpoint could not be authenticated.",
      sourceIp: (req.headers.get("x-real-ip") || forwarded || "unknown").slice(0, 80),
      userAgent: (req.headers.get("user-agent") || "unknown").slice(0, 500),
      requestPath: req.nextUrl.pathname,
      httpMethod: req.method,
      requestId: (req.headers.get("x-vercel-id") || req.headers.get("x-request-id") || "unknown").slice(0, 160),
      details: { httpStatus: error.status, reason: error.message.slice(0, 240) },
    });
  } catch (logError) {
    console.error("[Admin security audit] Could not persist rejected access event:", logError instanceof Error ? logError.message : "Unknown error");
  }
}

/** Validate the token AND confirm administrator authority. */
export async function verifyAdminIdentity(req: NextRequest): Promise<VerifiedUser> {
  try {
    const user = await verifyUser(req);

    let isAdmin = user.emailVerified && SUPER_ADMIN_EMAILS.includes(user.email);
    if (!isAdmin) {
      try {
        const { data: profile, error } = await createAdminClient()
          .from("profiles").select("role").eq("id", user.uid).maybeSingle();
        if (error) throw error;
        const role = String(profile?.role || "").trim().toLowerCase();
        isAdmin = role === "admin";
      } catch (roleReadError) {
        console.error("[Admin authorization] Server-side role lookup failed:", roleReadError instanceof Error ? roleReadError.message : "Unknown error");
        throw new AuthError("We could not verify your administrator role. Please try again or contact support.", 503);
      }
    }

    if (!isAdmin) throw new AuthError("Administrator access required.", 403);
    return { ...user, isAdmin: true };
  } catch (error) {
    if (error instanceof AuthError && (error.status === 401 || error.status === 403)) {
      await recordRejectedAdminAccess(req, error);
    }
    throw error;
  }
}


/** Admin API operations require both administrator identity and a short-lived PIN session. */
export async function verifyAdmin(req: NextRequest): Promise<VerifiedUser> {
  const user = await verifyAdminIdentity(req);
  if (!hasValidAdminPinSession(req, user.uid)) {
    throw new AuthError("Admin PIN verification required.", 428);
  }
  return user;
}
