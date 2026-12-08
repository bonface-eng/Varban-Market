import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const normalizeEmail = (value: unknown) => String(value || "").trim().toLowerCase();
const validEmail = (value: string) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const snap = await getAdminFirestore().doc("standardLiveReleaseAdministrators/config").get();
    const config = snap.data() || {};
    return NextResponse.json({
      requesterEmail: config.requesterEmail || "",
      approverEmail: config.approverEmail || "",
      configured: Boolean(config.requesterEmail && config.approverEmail),
      updatedAt: config.updatedAt || null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Standard live release administrators] Read failed", error);
    return NextResponse.json({ error: "Could not load Forex live release administrator settings." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const requesterEmail = normalizeEmail(body?.requesterEmail);
    const approverEmail = normalizeEmail(body?.approverEmail);
    if (!validEmail(requesterEmail) || !validEmail(approverEmail) || requesterEmail === approverEmail) {
      return NextResponse.json({ error: "Enter two different, valid administrator email addresses." }, { status: 400 });
    }

    const db = getAdminFirestore();
    const configRef = db.doc("standardLiveReleaseAdministrators/config");
    const controlRef = db.doc("systemControls/execution");
    const proposalRef = db.doc("standardLiveReleaseProposals/current");
    const now = Date.now();

    await db.runTransaction(async tx => {
      const [priorConfig, controlSnap, proposalSnap] = await Promise.all([
        tx.get(configRef), tx.get(controlRef), tx.get(proposalRef),
      ]);
      const control = controlSnap.data() || {};
      const proposal = proposalSnap.data() || {};
      if (control.enabled === true && control.killSwitchActive !== true) {
        throw new Error("STANDARD_ADMINS_CANNOT_CHANGE_WHILE_ENABLED");
      }
      if (proposal.status === "PENDING_REVIEW" && Number(proposal.expiresAt) > now) {
        throw new Error("STANDARD_ADMINS_CANNOT_CHANGE_WHILE_PENDING");
      }
      const previous = priorConfig.data() || {};
      if (priorConfig.exists && String(admin.email || '').toLowerCase() !== previous.requesterEmail && String(admin.email || '').toLowerCase() !== previous.approverEmail) {
        throw new Error("STANDARD_ADMIN_CONFIG_CHANGE_REQUIRES_ASSIGNED_ADMIN");
      }
      tx.set(configRef, {
        requesterEmail, approverEmail, updatedAt: now, updatedBy: admin.uid, updatedByEmail: String(admin.email || '').toLowerCase(),
      });
      tx.set(db.collection("liveExecutionAudit").doc(), {
        event: "STANDARD_LIVE_RELEASE_ADMINS_UPDATED", actorUid: admin.uid, actorEmail: admin.email,
        requesterEmail, approverEmail, at: now, source: "ADMIN_CONTROL_PANEL",
      });
    });

    return NextResponse.json({ ok: true, requesterEmail, approverEmail, updatedAt: now }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "STANDARD_ADMINS_CANNOT_CHANGE_WHILE_ENABLED") return NextResponse.json({ error: "Disable Forex live trading before changing the assigned release administrators." }, { status: 409 });
    if (code === "STANDARD_ADMINS_CANNOT_CHANGE_WHILE_PENDING") return NextResponse.json({ error: "Resolve or let the pending Forex live release request expire before changing administrator emails." }, { status: 409 });
    if (code === "STANDARD_ADMIN_CONFIG_CHANGE_REQUIRES_ASSIGNED_ADMIN") return NextResponse.json({ error: "Only one of the currently assigned release administrators may change these email assignments." }, { status: 403 });
    console.error("[Standard live release administrators] Update failed", error);
    return NextResponse.json({ error: "Could not save Forex live release administrator settings." }, { status: 503 });
  }
}
