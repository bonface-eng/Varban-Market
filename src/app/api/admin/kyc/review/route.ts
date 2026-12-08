import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { AuthError, verifyAdmin } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const userId = typeof body?.userId === "string" ? body.userId.trim() : "";
    const submissionId = typeof body?.submissionId === "string" ? body.submissionId.trim() : "";
    const action = body?.action;
    const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 500) : "";
    const faceCheck = body?.faceCheck && typeof body.faceCheck === "object" ? body.faceCheck : null;
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(userId) || (submissionId && !/^[A-Za-z0-9_-]{1,128}$/.test(submissionId)) || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "A valid applicant and KYC decision are required." }, { status: 400 });
    }
    if (action === "reject" && reason.length < 10) return NextResponse.json({ error: "Provide a rejection reason of at least 10 characters." }, { status: 400 });
    if (faceCheck) {
      const validManual = faceCheck.method === "manual"
        && faceCheck.distance === null
        && faceCheck.verdict === "review";
      const validAutomated = faceCheck.method === "automated"
        && Number.isFinite(Number(faceCheck.distance))
        && Number(faceCheck.distance) >= 0
        && Number(faceCheck.distance) <= 2
        && ["match", "review", "mismatch"].includes(faceCheck.verdict);
      if ((!validManual && !validAutomated)
        || typeof faceCheck.comparedAt !== "string"
        || !Number.isFinite(Date.parse(faceCheck.comparedAt))) {
        return NextResponse.json({ error: "The face comparison result is invalid." }, { status: 400 });
      }
    }
    if (action === "approve" && !faceCheck) {
      return NextResponse.json({ error: "Compare the applicant's selfie with the identity document before approval." }, { status: 422 });
    }
    if (action === "approve" && faceCheck?.verdict === "mismatch") {
      return NextResponse.json({ error: "The face comparison indicates a mismatch. This application cannot be approved." }, { status: 422 });
    }

    const db = getAdminFirestore();
    const userRef = db.doc("users/" + userId);
    const submissionRef = submissionId ? userRef.collection("kyc_submissions").doc(submissionId) : null;
    const now = Date.now();
    await db.runTransaction(async tx => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) throw new Error("KYC_USER_NOT_FOUND");
      const user = userSnap.data() || {};
      if (submissionRef) {
        const submissionSnap = await tx.get(submissionRef);
        if (!submissionSnap.exists || submissionSnap.data()?.status !== "Pending") throw new Error("KYC_SUBMISSION_NOT_PENDING");
        const submission = submissionSnap.data() || {};
        if (action === "approve") {
          const live = submission.faceCheck;
          const legacyLivenessPassed = live?.faceFound === true
            && live?.blinkSeen === true
            && live?.turnSeen === true
            && live?.livenessSkipped === false;
          const mediaPipeLivenessPassed = live?.challengeType === "mediapipe_face_landmarker"
            && live?.challengeCompleted === true
            && Array.isArray(live?.actionsCompleted)
            && live.actionsCompleted.length === 4
            && live.actionsCompleted[0] === "turn_first_side"
            && live.actionsCompleted[1] === "return_center"
            && live.actionsCompleted[2] === "turn_opposite_side"
            && live.actionsCompleted[3] === "return_center"
            && live?.faceFound === true
            && live?.turnSeen === true
            && live?.livenessSkipped === false;
          if (!legacyLivenessPassed && !mediaPipeLivenessPassed) {
            throw new Error("KYC_LIVENESS_INCOMPLETE");
          }
          const documentType = String(submission.documentType || "");
          const passport = documentType === "passport";
          const supportedDocument = ["passport", "national_id", "drivers_license"].includes(documentType);
          if (!supportedDocument || !String(submission.documentCountry || "").trim() ||
              !String(submission.documentNumber || "").trim() || !submission.storageKey ||
              !submission.selfieKey || (!passport && !submission.backKey)) {
            throw new Error("KYC_DOCUMENTS_INCOMPLETE");
          }
        }
        tx.update(submissionRef, {
          status: action === "approve" ? "Approved" : "Rejected",
          reviewedBy: admin.email || admin.uid, reviewedAt: new Date(now),
          reviewNote: action === "approve" ? "" : reason,
          ...(faceCheck ? { adminFaceCheck: faceCheck } : {}),
        });
      } else {
        if (user.status?.verificationStatus !== "Pending") throw new Error("KYC_SUBMISSION_NOT_PENDING");
        if (action === "approve") throw new Error("KYC_DOCUMENTS_INCOMPLETE");
      }
      tx.update(userRef, {
        "status.verificationStatus": action === "approve" ? "Verified" : "Rejected",
        "status.kycReviewedAt": new Date(now),
        "status.kycRejectionReason": action === "approve" ? FieldValue.delete() : reason,
      });
      tx.create(db.collection("adminLogs").doc(), {
        category: "kyc", timestamp: new Date(now), adminEmail: admin.email, adminUid: admin.uid,
        actionType: action === "approve" ? "KYC_APPROVE" : "KYC_REJECT", targetUser: userId,
        details: { submissionId: submissionId || null, reason: action === "approve" ? null : reason, faceCheck },
        status: "success",
      });
    });
    return NextResponse.json({ success: true, status: action === "approve" ? "Verified" : "Rejected" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "KYC_USER_NOT_FOUND") return NextResponse.json({ error: "Applicant not found." }, { status: 404 });
    if (code === "KYC_SUBMISSION_NOT_PENDING") return NextResponse.json({ error: "This KYC submission is no longer pending. Refresh the queue before deciding again." }, { status: 409 });
    if (code === "KYC_DOCUMENTS_INCOMPLETE") return NextResponse.json({ error: "Required identity documents are missing. The applicant cannot be approved." }, { status: 422 });
    if (code === "KYC_LIVENESS_INCOMPLETE") return NextResponse.json({ error: "The applicant must complete the live selfie challenge before approval." }, { status: 422 });
    console.error("[Admin KYC decision]", error);
    return NextResponse.json({ error: "The KYC decision could not be committed." }, { status: 503 });
  }
}
