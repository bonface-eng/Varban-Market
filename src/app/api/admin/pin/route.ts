import { NextRequest, NextResponse } from "next/server";
import { verifyAdminIdentity, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminDocument, setAdminDocument, createAdminDocument } from "@/app/lib/server/firestore-admin-rest";
import {
  ADMIN_PIN_COOKIE,
  ADMIN_PIN_SESSION_TTL_SECONDS,
  createAdminPinSession,
  hasValidAdminPinSession,
  hashAdminPin,
  verifyAdminPin,
} from "@/app/lib/server/admin-pin";

export const runtime = "nodejs";
const pinPath = (uid: string) => `adminSecurity/${uid}`;
const sessionPath = (uid: string) => `adminPinSessions/${uid}`;

function validatePin(value: unknown): value is string {
  return typeof value === "string" && /^\d{6,12}$/.test(value);
}

function requestSecurityContext(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = req.headers.get("x-real-ip")?.trim() || forwarded || "unknown";
  return {
    sourceIp: ip.slice(0, 80),
    userAgent: (req.headers.get("user-agent") || "unknown").slice(0, 500),
    requestPath: req.nextUrl.pathname,
    httpMethod: req.method,
    requestId: (req.headers.get("x-vercel-id") || req.headers.get("x-request-id") || "unknown").slice(0, 160),
  };
}

async function recordSecurityEvent(req: NextRequest, event: Record<string, unknown>) {
  try {
    await createAdminDocument("adminLogs", {
      category: "security",
      timestamp: new Date(),
      status: "blocked",
      severity: "warning",
      eventSource: "admin_pin",
      ...requestSecurityContext(req),
      ...event,
    });
  } catch (error) {
    console.error("[Security event] Could not persist event:", error instanceof Error ? error.message : "Unknown error");
  }
}

function errorResponse(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : "";
  if (/Firestore service request failed \(429\)|Quota exceeded|RESOURCE_EXHAUSTED/i.test(message)) {
    console.error("[Admin PIN] Firebase Firestore quota throttled PIN lookup.");
    return NextResponse.json(
      { error: "Firebase Firestore is temporarily throttling security lookups. Existing signed admin sessions remain valid; retry PIN verification shortly." },
      { status: 503 }
    );
  }
  console.error("[Admin PIN] Request failed:", error);
  return NextResponse.json({ error: "Admin PIN service is temporarily unavailable." }, { status: 503 });
}

async function unlockResponse(uid: string, email: string) {
  const session = createAdminPinSession(uid);
  await setAdminDocument(sessionPath(uid), {
    email,
    expiresAt: session.expiresAt,
    createdAt: new Date(),
  });
  const response = NextResponse.json({ success: true, expiresAt: session.expiresAt.toISOString() });
  response.cookies.set(ADMIN_PIN_COOKIE, session.value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_PIN_SESSION_TTL_SECONDS,
    expires: session.expiresAt,
  });
  return response;
}

export async function GET(req: NextRequest) {
  try {
    const user = await verifyAdminIdentity(req);
    const sessionActive = hasValidAdminPinSession(req, user.uid);
    if (sessionActive) {
      return NextResponse.json(
        { configured: true, sessionActive: true },
        { headers: { "Cache-Control": "no-store, private" } }
      );
    }
    const security = await getAdminDocument(pinPath(user.uid));
    return NextResponse.json({
      configured: typeof security?.pinHash === "string",
      sessionActive: false,
    }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyAdminIdentity(req);
    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const security = await getAdminDocument(pinPath(user.uid));

    if (action === "setup") {
      if (typeof security?.pinHash === "string") {
        return NextResponse.json({ error: "An admin PIN is already configured. Enter your current PIN." }, { status: 409 });
      }
      if (!validatePin(body.pin) || !validatePin(body.confirmPin)) {
        return NextResponse.json({ error: "Use a 6–12 digit numeric PIN." }, { status: 400 });
      }
      if (body.pin !== body.confirmPin) {
        return NextResponse.json({ error: "The PIN entries do not match." }, { status: 400 });
      }
      const pinHash = await hashAdminPin(body.pin);
      await setAdminDocument(pinPath(user.uid), {
        pinHash,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await recordSecurityEvent(req, {
        adminEmail: user.email,
        userId: user.uid,
        actionType: "admin_pin_configured",
        severity: "info",
        status: "success",
        description: "An administrator PIN was configured successfully.",
        details: { pinLength: body.pin.length },
      });
      return await unlockResponse(user.uid, user.email);
    }

    if (action === "verify") {
      if (typeof security?.pinHash !== "string") {
        return NextResponse.json({ error: "No admin PIN is configured. Set one up first." }, { status: 409 });
      }
      const lockedUntil = security.lockedUntil ? new Date(security.lockedUntil).getTime() : 0;
      if (Number.isFinite(lockedUntil) && lockedUntil > Date.now()) {
        await recordSecurityEvent(req, {
          adminEmail: user.email,
          userId: user.uid,
          actionType: "admin_pin_attempt_during_lockout",
          severity: "critical",
          description: "An administrator PIN verification was attempted while the account lockout was active.",
          details: { lockedUntil: new Date(lockedUntil).toISOString(), remainingSeconds: Math.ceil((lockedUntil - Date.now()) / 1000) },
        });
        return NextResponse.json({ error: "Too many incorrect attempts. Try again in 15 minutes." }, { status: 429 });
      }
      if (!validatePin(body.pin)) {
        await recordSecurityEvent(req, {
          adminEmail: user.email,
          userId: user.uid,
          actionType: "admin_pin_malformed_attempt",
          severity: "warning",
          description: "An administrator PIN verification request contained an invalid PIN format.",
          details: { reason: "PIN must contain 6–12 numeric digits." },
        });
        return NextResponse.json({ error: "Enter your 6–12 digit PIN." }, { status: 400 });
      }
      const matches = await verifyAdminPin(body.pin, security.pinHash);
      if (!matches) {
        const failedAttempts = Number(security.failedAttempts || 0) + 1;
        const locked = failedAttempts >= 5;
        await setAdminDocument(pinPath(user.uid), {
          ...security,
          failedAttempts: locked ? 0 : failedAttempts,
          lockedUntil: locked ? new Date(Date.now() + 15 * 60 * 1000) : null,
          updatedAt: new Date(),
        });
        await recordSecurityEvent(req, {
          adminEmail: user.email,
          userId: user.uid,
          actionType: locked ? "admin_pin_lockout" : "admin_pin_failed",
          severity: locked ? "critical" : failedAttempts >= 3 ? "high" : "warning",
          description: locked ? "Administrator PIN locked after five incorrect entries." : "An incorrect administrator PIN was entered.",
          status: locked ? "blocked" : "failed",
          details: { failedAttempts: locked ? 5 : failedAttempts, attemptsRemaining: locked ? 0 : 5 - failedAttempts, lockoutMinutes: locked ? 15 : 0 },
        });
        return NextResponse.json({
          error: locked ? "Too many incorrect attempts. Try again in 15 minutes." : "Incorrect PIN. Please try again.",
        }, { status: locked ? 429 : 401 });
      }
      await setAdminDocument(pinPath(user.uid), {
        ...security,
        failedAttempts: 0,
        lockedUntil: null,
        lastVerifiedAt: new Date(),
        updatedAt: new Date(),
      });
      await recordSecurityEvent(req, {
        adminEmail: user.email,
        userId: user.uid,
        actionType: "admin_pin_verified",
        severity: "info",
        status: "success",
        description: "Administrator PIN verification succeeded and a short-lived admin session was issued.",
        details: { sessionTtlSeconds: ADMIN_PIN_SESSION_TTL_SECONDS },
      });
      return await unlockResponse(user.uid, user.email);
    }

    return NextResponse.json({ error: "Unsupported PIN action." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Clear the browser's short-lived PIN session when an administrator signs out. */
export async function DELETE(req: NextRequest) {
  try {
    await verifyAdminIdentity(req);
    const response = NextResponse.json({ success: true });
    response.cookies.set(ADMIN_PIN_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
