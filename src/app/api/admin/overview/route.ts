import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { runAdminAggregation, runAdminStructuredQuery } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const usersQuery = { from: [{ collectionId: "users" }] };
    const [totals, verified, recent, allUsers] = await Promise.all([
      runAdminAggregation(usersQuery, [
        { alias: "userCount", count: {} },
        { alias: "totalBalance", sum: { field: { fieldPath: "balance" } } },
      ]),
      runAdminAggregation({
        ...usersQuery,
        where: { fieldFilter: { field: { fieldPath: "status.verificationStatus" }, op: "EQUAL", value: { stringValue: "Verified" } } },
      }, [{ alias: "verifiedCount", count: {} }]),
      runAdminStructuredQuery({
        from: [{ collectionId: "users" }],
        orderBy: [{ field: { fieldPath: "profile.createdAt" }, direction: "DESCENDING" }],
        limit: 5,
      }),
      runAdminStructuredQuery(usersQuery),
    ]);
    const recentUsers = recent.map(user => ({
      id: user.id,
      full_name: user.profile?.fullName || [user.profile?.firstName, user.profile?.lastName].filter(Boolean).join(" ") || "",
      country: user.profile?.country || "",
      balance: Number(user.balance) || 0,
      demoBalance: typeof user.demoBalance === "number" && Number.isFinite(user.demoBalance) ? user.demoBalance : 10000,
    }));
    return NextResponse.json({
      totalBalance: Number(totals.totalBalance) || 0,
      totalDemoBalance: allUsers.reduce((sum, user) => sum + (typeof user.demoBalance === "number" && Number.isFinite(user.demoBalance) ? user.demoBalance : 10000), 0),
      userCount: Number(totals.userCount) || 0,
      verifiedCount: Number(verified.verifiedCount) || 0,
      recentUsers,
      generatedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin overview]", error);
    return NextResponse.json({ error: "Could not load platform overview." }, { status: 503 });
  }
}
