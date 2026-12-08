import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { DEFAULT_SYNTHETIC_CONFIGS } from "@/app/lib/synthetic/engine";
import { winChance, type ContractSide, type ContractType } from "@/app/lib/synthetic/derived-contracts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowedSides: Record<string, string[]> = {
  RISE_FALL: ["RISE", "FALL"], EVEN_ODD: ["EVEN", "ODD"],
  MATCHES_DIFFERS: ["MATCHES", "DIFFERS"], OVER_UNDER: ["OVER", "UNDER"],
  RESET_CALL_PUT: ["RESET_CALL", "RESET_PUT"],
};
const validDocumentReference = (value: unknown) =>
  typeof value === "string" && !/^[a-f0-9]{64}$/i.test(value.trim()) && /^[A-Za-z0-9][A-Za-z0-9 ._/#-]{2,127}$/.test(value.trim());

function validateMatrix(matrix: any[]) {
  if (!Array.isArray(matrix) || matrix.length < 1 || matrix.length > 3000) throw new Error("INVALID_VALIDATION_MATRIX");
  const seen = new Set<string>();
  for (const item of matrix) {
    const symbol = String(item?.symbol || "");
    const type = String(item?.type || "");
    const side = String(item?.side || "");
    const digit = Number(item?.digit);
    const duration = Number(item?.duration);
    const unit = String(item?.unit || "");
    const market = DEFAULT_SYNTHETIC_CONFIGS[symbol];
    if (!market?.active || !allowedSides[type]?.includes(side) || !Number.isInteger(digit) || digit < 0 || digit > 9 ||
        !Number.isInteger(duration) || duration < 1 || duration > 86400 || !["ticks", "m", "h"].includes(unit)) {
      throw new Error("INVALID_VALIDATION_MATRIX");
    }
    const key = [symbol, type, side, digit, duration, unit].join("|");
    if (seen.has(key)) throw new Error("DUPLICATE_VALIDATION_CASE");
    seen.add(key);
    const probability = winChance(side as ContractSide, digit);
    const observed = Number(item.observedWinRate);
    const low = Number(item.confidenceIntervalLow);
    const high = Number(item.confidenceIntervalHigh);
    if (probability <= 0 || probability >= 1 || Number(item.sampleCount) < 1_000_000 || !Number.isFinite(observed) || !Number.isFinite(low) ||
        !Number.isFinite(high) || observed < 0 || observed > 1 || low < 0 || high > 1 || low > high ||
        Math.abs(observed - probability) > 0.005 || low > probability || high < probability) {
      throw new Error("STATISTICAL_CALIBRATION_FAILED");
    }
  }
  return matrix.map(item => ({
    symbol: String(item.symbol), type: String(item.type) as ContractType, side: String(item.side) as ContractSide,
    digit: Number(item.digit), duration: Number(item.duration), unit: String(item.unit),
    sampleCount: Number(item.sampleCount), observedWinRate: Number(item.observedWinRate),
    confidenceIntervalLow: Number(item.confidenceIntervalLow), confidenceIntervalHigh: Number(item.confidenceIntervalHigh),
    approved: true,
  }));
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyAdmin(req);
    const body = await req.json().catch(() => null);
    const action = String(body?.action || "");
    if (!["submit", "approve"].includes(action)) return NextResponse.json({ error: "Choose submit or approve." }, { status: 400 });
    const db = getAdminFirestore();
    const profileRef = db.doc(`derivedLiveApprovers/${user.uid}`);
    const proposalRef = db.doc("derivedLiveModelValidationProposal/current");
    const controlRef = db.doc("systemControls/derivedLiveTrading");
    const profileSnap = await profileRef.get();
    const profile = profileSnap.data() || {};
    if (!profileSnap.exists || profile.active !== true) return NextResponse.json({ error: "You are not assigned as a model-validation reviewer." }, { status: 403 });
    const now = Date.now();

    if (action === "submit") {
      if (!Array.isArray(profile.canSubmitDomains) ||
          !profile.canSubmitDomains.includes("statistical") || !profile.canSubmitDomains.includes("marketModel")) {
        return NextResponse.json({ error: "Both statistical and market-model submission permissions are required." }, { status: 403 });
      }
      if (!validDocumentReference(body.evidenceRef)) return NextResponse.json({ error: "Enter the model report's official reference number (3–128 characters)." }, { status: 400 });
      const matrix = validateMatrix(body.validationMatrix);
      if (JSON.stringify(matrix).length > 700_000) return NextResponse.json({ error: "The validation matrix is too large; split the report into supported cases." }, { status: 413 });
      await db.runTransaction(async tx => {
        const prior = await tx.get(proposalRef);
        if (prior.exists && prior.data()?.status === "PENDING_REVIEW") throw new Error("MODEL_REVIEW_PENDING");
        tx.set(proposalRef, { status: "PENDING_REVIEW", proposedBy: user.uid, proposerEmail: user.email,
          evidenceRef: String(body.evidenceRef).trim(),
          validationMatrix: matrix, submittedAt: now, expiresAt: now + 7 * 86400_000 });
        tx.set(controlRef, { modelValidation: { status: "PENDING_REVIEW", validationMatrix: [] } }, { merge: true });
      });
      return NextResponse.json({ ok: true, status: "PENDING_REVIEW", cases: matrix.length });
    }

    if (!Array.isArray(profile.canApproveDomains) ||
        !profile.canApproveDomains.includes("statistical") || !profile.canApproveDomains.includes("marketModel")) {
      return NextResponse.json({ error: "Independent statistical and market-model review permissions are required." }, { status: 403 });
    }
    const result = await db.runTransaction(async tx => {
      const proposalSnap = await tx.get(proposalRef);
      if (!proposalSnap.exists) throw new Error("MODEL_PROPOSAL_NOT_FOUND");
      const proposal = proposalSnap.data() || {};
      if (proposal.status !== "PENDING_REVIEW" || Number(proposal.expiresAt) <= now) throw new Error("MODEL_PROPOSAL_EXPIRED");
      if (proposal.proposedBy === user.uid) throw new Error("MODEL_FOUR_EYES_REQUIRED");
      const validationMatrix = validateMatrix(proposal.validationMatrix || []);
      tx.set(controlRef, { modelValidation: {
        status: "PASS", evidenceRef: String(proposal.evidenceRef),
        independentReviewer: user.uid, validatedAt: new Date(now).toISOString(),
        validationMatrix: validationMatrix.map(item => ({ ...item, reviewedBy: user.uid })),
      } }, { merge: true });
      tx.update(proposalRef, { status: "APPROVED", reviewedBy: user.uid, reviewedAt: now });
      return { cases: validationMatrix.length, reviewedAt: now };
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = error instanceof Error ? error.message : "";
    if (code === "MODEL_FOUR_EYES_REQUIRED") return NextResponse.json({ error: "The submitter cannot independently approve the model-validation report." }, { status: 403 });
    if (code === "MODEL_REVIEW_PENDING") return NextResponse.json({ error: "A model-validation report is already awaiting review." }, { status: 409 });
    if (code === "MODEL_PROPOSAL_NOT_FOUND" || code === "MODEL_PROPOSAL_EXPIRED") return NextResponse.json({ error: "A current model-validation proposal is required." }, { status: 409 });
    if (["INVALID_VALIDATION_MATRIX", "DUPLICATE_VALIDATION_CASE", "STATISTICAL_CALIBRATION_FAILED"].includes(code)) {
      return NextResponse.json({ error: code }, { status: 400 });
    }
    console.error("[Derived model validation]", error);
    return NextResponse.json({ error: "Could not update model-validation evidence." }, { status: 503 });
  }
}
