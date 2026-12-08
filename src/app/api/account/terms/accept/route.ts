import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TERMS_VERSION = "2026-11-18";
const ACCEPTED_DOCUMENTS = [
  "/terms", "/terms/privacy", "/terms/risk-disclosure", "/terms/aml-kyc",
  "/terms/trading-rules", "/terms/fees", "/terms/complaints", "/terms/market-data",
];

export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req, { allowUnverified: true });
    const body = await req.json().catch(() => null);
    if (body?.accepted !== true || body?.termsVersion !== TERMS_VERSION) {
      return NextResponse.json({ error: "Please accept the current legal agreement before continuing." }, { status: 400 });
    }

    const db = getAdminFirestore();
    const userRef = db.doc(`users/${uid}`);
    const acceptedAt = new Date();
    await db.runTransaction(async tx => {
      const snap = await tx.get(userRef);
      if (!snap.exists) throw new Error("ACCOUNT_PROFILE_NOT_FOUND");
      tx.set(userRef, {
        legalAcceptance: {
          accepted: true,
          version: TERMS_VERSION,
          documentsAccepted: ACCEPTED_DOCUMENTS,
          acceptedAt,
          acceptedByUid: uid,
          recordedBy: "registration",
        },
      }, { merge: true });
    });
    return NextResponse.json({ success: true, termsVersion: TERMS_VERSION }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ACCOUNT_PROFILE_NOT_FOUND") {
      return NextResponse.json({ error: "Your account profile could not be found." }, { status: 404 });
    }
    console.error("[Legal acceptance]", error);
    return NextResponse.json({ error: "Your legal acceptance could not be recorded. Please retry." }, { status: 503 });
  }
}
