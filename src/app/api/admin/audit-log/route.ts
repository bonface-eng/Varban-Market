import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { createAdminDocument } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => ({}));
    const actionType = typeof body.actionType === "string" ? body.actionType.trim().slice(0, 120) : "";
    const targetUser = typeof body.targetUser === "string" ? body.targetUser.trim().slice(0, 160) : "--";
    const category = typeof body.category === "string" ? body.category.trim().slice(0, 80) : "administration";
    const details = body.details ?? {};
    if (!actionType) return NextResponse.json({ error: "An action type is required." }, { status: 400 });
    const serialized = JSON.stringify(details);
    if (serialized.length > 5000) return NextResponse.json({ error: "Audit details are too large." }, { status: 413 });
    await createAdminDocument("adminLogs", {
      timestamp: new Date(),
      adminEmail: admin.email,
      adminUid: admin.uid,
      actionType,
      targetUser,
      category,
      details,
      status: "Success",
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin audit log]", error);
    return NextResponse.json({ error: "Could not write the audit event." }, { status: 503 });
  }
}
