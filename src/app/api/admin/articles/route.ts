import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const categories = ["Insight", "Strategy", "Market Update"];
const statuses = ["Draft", "Published"];
const validId = (id: unknown) => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id);

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const content = typeof body?.body === "string" ? body.body.trim() : "";
    const category = body?.category;
    const assetTag = typeof body?.assetTag === "string" ? body.assetTag.trim().slice(0, 80) : "";
    const status = body?.status;
    if (!title || title.length > 180 || !content || content.length > 30000 || !categories.includes(category) || !statuses.includes(status) || (body?.id != null && !validId(body.id))) {
      return NextResponse.json({ error: "Enter a valid title, briefing body, category and publication status." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const ref = body.id ? db.collection("articles").doc(body.id) : db.collection("articles").doc();
    const now = new Date();
    await db.runTransaction(async tx => {
      const prior = body.id ? await tx.get(ref) : null;
      if (body.id && !prior?.exists) throw new Error("ARTICLE_NOT_FOUND");
      const existing = prior?.data() || {};
      tx.set(ref, {
        id: ref.id, title, body: content, category, assetTag, status,
        author: existing.author || admin.email || "Admin",
        timestamp: existing.timestamp || now,
        updatedAt: now,
      });
      tx.create(db.collection("adminLogs").doc(), {
        category: "content", timestamp: now, adminEmail: admin.email, adminUid: admin.uid,
        actionType: body.id ? "ARTICLE_UPDATED" : "ARTICLE_CREATED",
        targetUser: ref.id, details: { title, status, category }, status: "success",
      });
    });
    return NextResponse.json({ success: true, id: ref.id }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ARTICLE_NOT_FOUND") return NextResponse.json({ error: "The briefing no longer exists. Refresh the list." }, { status: 404 });
    console.error("[Admin articles POST]", error);
    return NextResponse.json({ error: "The briefing could not be saved." }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    if (!validId(body?.id)) return NextResponse.json({ error: "A valid briefing ID is required." }, { status: 400 });
    const db = getAdminFirestore();
    const ref = db.collection("articles").doc(body.id);
    const now = new Date();
    await db.runTransaction(async tx => {
      const prior = await tx.get(ref);
      if (!prior.exists) throw new Error("ARTICLE_NOT_FOUND");
      tx.delete(ref);
      tx.create(db.collection("adminLogs").doc(), {
        category: "content", timestamp: now, adminEmail: admin.email, adminUid: admin.uid,
        actionType: "ARTICLE_DELETED", targetUser: body.id,
        details: { title: String(prior.data()?.title || "").slice(0, 180) }, status: "success",
      });
    });
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ARTICLE_NOT_FOUND") return NextResponse.json({ error: "The briefing no longer exists." }, { status: 404 });
    console.error("[Admin articles DELETE]", error);
    return NextResponse.json({ error: "The briefing could not be deleted." }, { status: 503 });
  }
}
