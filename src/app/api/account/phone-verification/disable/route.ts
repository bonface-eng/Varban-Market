import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { deleteAdminDocument } from "@/app/lib/server/firestore-admin-rest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req);
    const db = getAdminFirestore();
    const userRef = db.doc(`users/${uid}`);
    await db.runTransaction(async tx => {
      const snap = await tx.get(userRef);
      if (!snap.exists) throw new Error("ACCOUNT_PROFILE_NOT_FOUND");
      tx.set(userRef, {
        status: {
          phoneVerified: false,
          phoneVerifiedAt: null,
          phoneVerificationDisabledAt: new Date(),
        },
      }, { merge: true });
    });
    await deleteAdminDocument(`otp_codes/${uid}`).catch(() => undefined);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ACCOUNT_PROFILE_NOT_FOUND") {
      return NextResponse.json({ error: "Your account profile could not be found." }, { status: 404 });
    }
    console.error("[Phone verification disable]", error);
    return NextResponse.json({ error: "Phone verification could not be disabled. Please retry." }, { status: 503 });
  }
}
