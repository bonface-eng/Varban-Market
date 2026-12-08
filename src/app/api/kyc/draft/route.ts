import { NextRequest, NextResponse } from "next/server";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DOCUMENT_TYPES = ["passport", "national_id", "drivers_license"] as const;
const SLOTS = ["front", "back", "selfie"] as const;

function validStorageKey(value: unknown, uid: string): value is string {
  return typeof value === "string"
    && value.length <= 512
    && value.startsWith(`users/${uid}/kyc/`)
    && !value.includes("..");
}

function validMeta(value: unknown) {
  if (value == null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const name = typeof (value as any).name === "string" ? (value as any).name.slice(0, 160) : "";
  const size = Number((value as any).size);
  const type = typeof (value as any).type === "string" ? (value as any).type.slice(0, 80) : "";
  if (!name || !Number.isFinite(size) || size < 1 || size > 10 * 1024 * 1024) return null;
  return { name, size, type };
}

export async function GET(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req);
    const db = getAdminFirestore();
    const [userSnap, draftSnap] = await Promise.all([
      db.doc(`users/${uid}`).get(),
      db.doc(`users/${uid}/kyc_drafts/current`).get(),
    ]);
    if (!userSnap.exists) return NextResponse.json({ error: "Your account profile could not be found." }, { status: 404 });
    const status = String(userSnap.data()?.status?.verificationStatus || "Not Verified");
    if (status !== "Not Verified" && status !== "Rejected") {
      return NextResponse.json({ draft: null, status }, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json(
      { draft: draftSnap.exists ? draftSnap.data() : null, status },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[KYC draft] Load failed:", error);
    return NextResponse.json({ error: "Your saved verification progress could not be loaded." }, { status: 503 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid verification draft." }, { status: 400 });
    }

    const documentType = body.documentType;
    const documentCountry = typeof body.documentCountry === "string" ? body.documentCountry.trim() : "";
    const documentNumber = typeof body.documentNumber === "string" ? body.documentNumber.trim() : "";
    const step = Number(body.step);
    if (typeof documentType !== "string" || !DOCUMENT_TYPES.includes(documentType as typeof DOCUMENT_TYPES[number])
      || documentCountry.length > 100
      || documentNumber.length > 30
      || (documentNumber && !/^[A-Za-z0-9 /-]{4,30}$/.test(documentNumber))
      || !Number.isInteger(step) || step < 0 || step > 3) {
      return NextResponse.json({ error: "Check the document details and try saving again." }, { status: 400 });
    }

    const keys: Record<string, string | null> = {};
    for (const slot of SLOTS) {
      const field = slot === "front" ? "storageKey" : slot === "back" ? "backKey" : "selfieKey";
      const value = body[field] ?? null;
      if (value !== null && !validStorageKey(value, uid)) {
        return NextResponse.json({ error: "An uploaded document reference is invalid." }, { status: 400 });
      }
      keys[field] = value;
    }
    if (documentType === "passport" && keys.backKey) {
      return NextResponse.json({ error: "A passport draft cannot contain a back-side document." }, { status: 400 });
    }

    const metadata: Record<string, ReturnType<typeof validMeta>> = {};
    for (const slot of SLOTS) {
      const field = slot === "front" ? "frontMeta" : slot === "back" ? "backMeta" : "selfieMeta";
      const raw = body[field] ?? null;
      if (raw != null && !validMeta(raw)) {
        return NextResponse.json({ error: "An uploaded file detail is invalid." }, { status: 400 });
      }
      metadata[field] = validMeta(raw);
    }

    const allowedActions = new Set(["turn_first_side", "return_center", "turn_opposite_side"]);
    const faceCheck = body.faceCheck && typeof body.faceCheck === "object" && !Array.isArray(body.faceCheck)
      ? {
          faceFound: body.faceCheck.faceFound === true,
          blinkSeen: body.faceCheck.blinkSeen === true,
          turnSeen: body.faceCheck.turnSeen === true,
          livenessSkipped: body.faceCheck.livenessSkipped === true,
          ...(body.faceCheck.challengeType === "mediapipe_face_landmarker" ? {
            challengeType: "mediapipe_face_landmarker",
            challengeCompleted: body.faceCheck.challengeCompleted === true,
            actionsCompleted: Array.isArray(body.faceCheck.actionsCompleted)
              ? body.faceCheck.actionsCompleted.filter((action: unknown) => typeof action === "string" && allowedActions.has(action)).slice(0, 4)
              : [],
          } : {}),
        }
      : null;

    const db = getAdminFirestore();
    const userRef = db.doc(`users/${uid}`);
    const draftRef = db.doc(`users/${uid}/kyc_drafts/current`);
    await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) throw new Error("KYC_PROFILE_NOT_FOUND");
      const status = String(userSnap.data()?.status?.verificationStatus || "Not Verified");
      if (status !== "Not Verified" && status !== "Rejected") throw new Error("KYC_STATUS_NOT_ELIGIBLE");
      tx.set(draftRef, {
        documentType,
        documentCountry,
        documentNumber,
        step,
        ...keys,
        ...metadata,
        faceCheck,
        updatedAt: new Date(),
      }, { merge: true });
    });

    return NextResponse.json({ success: true, savedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "KYC_PROFILE_NOT_FOUND") return NextResponse.json({ error: "Your account profile could not be found." }, { status: 404 });
    if (code === "KYC_STATUS_NOT_ELIGIBLE") return NextResponse.json({ error: "A new verification draft cannot be saved while your application is under review." }, { status: 409 });
    console.error("[KYC draft] Save failed:", error);
    return NextResponse.json({ error: "Your verification progress could not be saved. Please try again." }, { status: 503 });
  }
}
