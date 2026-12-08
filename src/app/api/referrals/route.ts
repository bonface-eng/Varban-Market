import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await verifyUser(req);
    const db = getAdminFirestore();
    const owner = await db.doc(`users/${user.uid}`).get();
    const ownerCode = owner.data()?.referralCode;
    const queries = [
      db.collection("users").where("referredBy", "==", user.uid).get(),
      ...(typeof ownerCode === "string" && ownerCode
        ? [db.collection("users").where("referral.referredBy", "==", ownerCode).get()]
        : []),
    ];
    // Include both the canonical UID attribution and legacy code-based records
    // created by older Google-registration flows.
    const snapshots = await Promise.all(queries);
    const unique = new Map<string, any>();
    for (const snapshot of snapshots) {
      for (const doc of snapshot.docs) unique.set(doc.id, doc);
    }
    const referrals = Array.from(unique.values()).map(doc => {
      const data = doc.data();
      const profile = data.profile || {};
      const status = data.status || {};
      const fullName = profile.fullName ||
        [profile.firstName, profile.lastName].filter(Boolean).join(" ") || "New trader";
      return {
        id: doc.id,
        fullName,
        createdAt: profile.createdAt || status.createdAt || data.referralAttributedAt || null,
        verificationStatus: status.verificationStatus || "Not Verified",
        isActive: status.verificationStatus === "Verified",
      };
    }).sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });
    return NextResponse.json({ referrals });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Referral list API]", error);
    return NextResponse.json({ error: "Referral activity is temporarily unavailable." }, { status: 500 });
  }
}
