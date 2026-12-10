import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EXPECTED_TEAM_ID = "team_xevK6g1ZfhzvkXS3q7PeCKNu";
const EXPECTED_PROJECT_ID = "prj_ukZYeALK5g2vcXwQnCj109h8wSex";
const EXPECTED_PROJECT_NAME = "varban-markets";
const ALLOWED_EVENTS = new Set([
  "deployment.created",
  "deployment.succeeded",
  "deployment.promoted",
  "deployment.error",
  "deployment.canceled",
]);

type VercelEvent = {
  id?: string;
  type?: string;
  createdAt?: number | string;
  region?: string | null;
  payload?: Record<string, unknown>;
};

function isValidSignature(rawBody: string, signature: string, secret: string): boolean {
  if (!/^[a-f0-9]{40}$/i.test(signature)) return false;
  const expected = createHmac("sha1", secret).update(rawBody, "utf8").digest();
  const received = Buffer.from(signature, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function POST(req: NextRequest) {
  const secret = process.env.VERCEL_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[Vercel webhook] VERCEL_WEBHOOK_SECRET is not configured.");
    return NextResponse.json({ error: "Webhook receiver is not configured." }, { status: 503 });
  }

  const rawBody = await req.text();
  if (Buffer.byteLength(rawBody, "utf8") > 512 * 1024) {
    return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  }

  const signature = req.headers.get("x-vercel-signature") || "";
  if (!isValidSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event: VercelEvent;
  try {
    event = JSON.parse(rawBody) as VercelEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!event.id || !/^[A-Za-z0-9_-]{1,180}$/.test(event.id) || !event.type || !ALLOWED_EVENTS.has(event.type)) {
    return NextResponse.json({ error: "Unsupported or malformed Vercel event." }, { status: 400 });
  }

  const payload = event.payload || {};
  const team = payload.team as Record<string, unknown> | undefined;
  const project = payload.project as Record<string, unknown> | undefined;
  const deployment = payload.deployment as Record<string, unknown> | undefined;
  const teamId = typeof team?.id === "string" ? team.id : "";
  const projectId = typeof project?.id === "string"
    ? project.id
    : typeof payload.projectId === "string" ? payload.projectId : "";
  const projectName = typeof project?.name === "string"
    ? project.name
    : typeof deployment?.name === "string" ? deployment.name : "";

  if (teamId !== EXPECTED_TEAM_ID) {
    return NextResponse.json({ error: "Webhook team does not match this project." }, { status: 403 });
  }
  if (projectId !== EXPECTED_PROJECT_ID) {
    return NextResponse.json({ error: "Webhook project does not match Skydale Global Market." }, { status: 403 });
  }

  try {
    const db = getAdminFirestore();
    const ref = db.collection("vercelWebhookEvents").doc(event.id);
    const existing = await ref.get();
    if (existing.exists) return NextResponse.json({ received: true, duplicate: true });

    const receivedAt = new Date();
    const createdAt = event.createdAt
      ? new Date(typeof event.createdAt === "number" ? event.createdAt : event.createdAt)
      : receivedAt;
    try {
      await ref.create({
        provider: "vercel",
        eventId: event.id,
        eventType: event.type,
        region: typeof event.region === "string" ? event.region : null,
        projectId: EXPECTED_PROJECT_ID,
        projectName: EXPECTED_PROJECT_NAME,
        teamId: EXPECTED_TEAM_ID,
        createdAt: Number.isNaN(createdAt.getTime()) ? receivedAt : createdAt,
        receivedAt,
        payload,
        deliveryStatus: "received",
      });
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: string | number }).code
        : undefined;
      if (code === 6 || code === "already-exists" || code === "ALREADY_EXISTS") {
        return NextResponse.json({ received: true, duplicate: true });
      }
      throw error;
    }

    return NextResponse.json({ received: true }, { status: 202 });
  } catch (error) {
    console.error("[Vercel webhook] Could not persist event:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Webhook event could not be stored." }, { status: 503 });
  }
}
