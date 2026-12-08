import { NextRequest, NextResponse } from "next/server";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { runAdminStructuredQuery } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const users = await runAdminStructuredQuery({ from: [{ collectionId: "users" }] });
    const clients = users.map((user) => ({
      id: user.id,
      full_name: user.profile?.fullName || [user.profile?.firstName, user.profile?.lastName].filter(Boolean).join(" ") || "",
      email: user.profile?.email || "",
      country: user.profile?.country || "",
      phone_number: String(user.profile?.phone || user.phoneNumber || user.profile?.phoneNumber || ""),
      verification_status: user.status?.verificationStatus || "Not Verified",
      role: user.status?.role || "Trader",
      real_balance: Number.isFinite(Number(user.balance)) ? Number(user.balance) : 0,
      demo_balance: typeof user.demoBalance === "number" && Number.isFinite(user.demoBalance) ? user.demoBalance : 10000,
      created: user.profile?.createdAt || user.status?.createdAt || null,
    }));
    return NextResponse.json({ clients, count: clients.length, generatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin clients]", error);
    return NextResponse.json({ error: "Could not load client accounts and balances." }, { status: 503 });
  }
}
