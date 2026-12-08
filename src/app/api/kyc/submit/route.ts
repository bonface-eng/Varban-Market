import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DOCUMENT_TYPES = ["passport", "national_id", "drivers_license"];

function validStorageKey(value: unknown, uid: string): value is string {
  return typeof value === "string"
    && value.length <= 512
    && value.startsWith(`users/${uid}/kyc/`)
    && !value.includes("..");
}

export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req);
    const body = await req.json().catch(() => null);
    const documentType = typeof body?.documentType === "string" ? body.documentType : "";
    const documentCountry = typeof body?.documentCountry === "string" ? body.documentCountry.trim() : "";
    const documentNumber = typeof body?.documentNumber === "string" ? body.documentNumber.trim() : "";
    const storageKey = body?.storageKey;
    const backKey = body?.backKey ?? null;
    const selfieKey = body?.selfieKey;
    const faceCheck = body?.faceCheck;

    // Never accept a static selfie or client payload that says the live challenge was skipped.
    const legacyLiveCheckPassed = faceCheck
      && faceCheck.faceFound === true
      && faceCheck.blinkSeen === true
      && faceCheck.turnSeen === true
      && faceCheck.livenessSkipped === false;
    const mediaPipeLiveCheckPassed = faceCheck
      && faceCheck.challengeType === "mediapipe_face_landmarker"
      && faceCheck.challengeCompleted === true
      && Array.isArray(faceCheck.actionsCompleted)
      && faceCheck.actionsCompleted.length === 4
      && faceCheck.actionsCompleted[0] === "turn_first_side"
      && faceCheck.actionsCompleted[1] === "return_center"
      && faceCheck.actionsCompleted[2] === "turn_opposite_side"
      && faceCheck.actionsCompleted[3] === "return_center"
      && faceCheck.faceFound === true
      && faceCheck.turnSeen === true
      && faceCheck.livenessSkipped === false;
    const liveCheckPassed = faceCheck
      && typeof faceCheck === "object"
      && !Array.isArray(faceCheck)
      && (legacyLiveCheckPassed || mediaPipeLiveCheckPassed);

    if (!DOCUMENT_TYPES.includes(documentType)
      || documentCountry.length < 2 || documentCountry.length > 100
      || !/^[A-Za-z0-9\- /]{4,30}$/.test(documentNumber)
      || !validStorageKey(storageKey, uid)
      || !validStorageKey(selfieKey, uid)
      || (documentType !== "passport" && !validStorageKey(backKey, uid))
      || (documentType === "passport" && backKey !== null && !validStorageKey(backKey, uid))
      || !liveCheckPassed) {
      return NextResponse.json({ error: "Complete the identity details and upload all required documents before submitting." }, { status: 400 });
    }

    const db = getAdminFirestore();
    const userRef = db.doc(`users/${uid}`);
    const submissions = userRef.collection("kyc_submissions");
    const draftRef = userRef.collection("kyc_drafts").doc("current");
    const pendingQuery = submissions.where("status", "==", "Pending").limit(1);
    const submissionId = await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) throw new Error("KYC_PROFILE_NOT_FOUND");
      const currentStatus = String(userSnap.data()?.status?.verificationStatus || "Not Verified");
      const pendingSnap = await tx.get(pendingQuery);

      // A retry after a lost response must not create a second pending application.
      if (currentStatus === "Pending" && !pendingSnap.empty) {
        tx.delete(draftRef);
        return pendingSnap.docs[0].id;
      }
      if (currentStatus !== "Not Verified" && currentStatus !== "Rejected") {
        throw new Error("KYC_STATUS_NOT_ELIGIBLE");
      }
      if (!pendingSnap.empty) return pendingSnap.docs[0].id;

      const submissionRef = submissions.doc();
      const now = new Date();
      tx.create(submissionRef, {
        status: "Pending",
        documentType,
        documentCountry,
        documentNumber,
        storageKey,
        backKey,
        selfieKey,
        faceCheck: { ...faceCheck, source: faceCheck.challengeType === "mediapipe_face_landmarker" ? "mediapipe_browser_head_turn_challenge" : "legacy_browser_liveness_challenge", checkedAt: now.toISOString() },
        createdAt: now,
      });
      tx.update(userRef, {
        "status.verificationStatus": "Pending",
        "status.kycSubmittedAt": now,
      });
      tx.delete(draftRef);
      return submissionRef.id;
    });

    return NextResponse.json(
      { success: true, submissionId, status: "Pending" },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const code = error instanceof Error ? error.message : "";
    if (code === "KYC_PROFILE_NOT_FOUND") return NextResponse.json({ error: "Your account profile could not be found." }, { status: 404 });
    if (code === "KYC_STATUS_NOT_ELIGIBLE") return NextResponse.json({ error: "Your current verification status does not allow a new submission." }, { status: 409 });
    console.error("[KYC submission] Failed:", error);
    return NextResponse.json({ error: "Your verification could not be submitted. Please try again." }, { status: 503 });
  }
}
