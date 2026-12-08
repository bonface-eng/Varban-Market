import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const validId = (id: unknown) => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id);

export async function PATCH(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    if (!validId(body?.id) || body?.status !== "Read") return NextResponse.json({ error: "A valid message and status are required." }, { status: 400 });
    const db = getAdminFirestore();
    const ref = db.collection("contact_messages").doc(body.id);
    const now = new Date();
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error("MESSAGE_NOT_FOUND");
      tx.update(ref, { status: "Read", readAt: now, readBy: admin.uid });
      tx.create(db.collection("adminLogs").doc(), {
        category: "support", timestamp: now, adminEmail: admin.email, adminUid: admin.uid,
        actionType: "SUPPORT_MESSAGE_MARKED_READ", targetUser: body.id, details: {}, status: "success",
      });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "MESSAGE_NOT_FOUND") return NextResponse.json({ error: "The support message no longer exists." }, { status: 404 });
    console.error("[Admin inbox PATCH]", error);
    return NextResponse.json({ error: "The support message could not be updated." }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    if (!validId(body?.id)) return NextResponse.json({ error: "A valid message ID is required." }, { status: 400 });
    const db = getAdminFirestore();
    const ref = db.collection("contact_messages").doc(body.id);
    const now = new Date();
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error("MESSAGE_NOT_FOUND");
      tx.delete(ref);
      tx.create(db.collection("adminLogs").doc(), {
        category: "support", timestamp: now, adminEmail: admin.email, adminUid: admin.uid,
        actionType: "SUPPORT_MESSAGE_DELETED", targetUser: body.id,
        details: { topic: String(snap.data()?.topic || "").slice(0, 180) }, status: "success",
      });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "MESSAGE_NOT_FOUND") return NextResponse.json({ error: "The support message no longer exists." }, { status: 404 });
    console.error("[Admin inbox DELETE]", error);
    return NextResponse.json({ error: "The support message could not be deleted." }, { status: 503 });
  }
}
