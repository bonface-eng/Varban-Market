import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminDocument, commitAdminRoleChange } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => ({}));
    const targetUid = typeof body.userId === "string" ? body.userId.trim() : "";
    const role = body.role;
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(targetUid) || !["Admin", "Trader"].includes(role)) {
      return NextResponse.json({ error: "A valid user and role are required." }, { status: 400 });
    }
    if (targetUid === admin.uid && role !== "Admin") {
      return NextResponse.json({ error: "You cannot remove your own administrator access here." }, { status: 409 });
    }
    const target = await getAdminDocument("users/" + targetUid);
    if (!target) return NextResponse.json({ error: "User account not found." }, { status: 404 });
    const targetEmail = String(target.profile?.email || "").toLowerCase();
    if (["macos8388@gmail.com", "bonfacewana3072@gmail.com"].includes(targetEmail)) {
      return NextResponse.json({ error: "Protected root administrator roles cannot be changed from the user directory." }, { status: 403 });
    }
    const previousRole = target.status?.role || "Trader";
    if (previousRole === role) return NextResponse.json({ success: true, role });
    await commitAdminRoleChange({ userId: targetUid, role, adminEmail: admin.email, adminUid: admin.uid, previousRole });
    return NextResponse.json({ success: true, role });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin user role]", error);
    return NextResponse.json({ error: "Could not update the user's role." }, { status: 503 });
  }
}
