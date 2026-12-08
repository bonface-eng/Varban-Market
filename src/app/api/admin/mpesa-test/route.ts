import { randomBytes, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { getMpesaConfig, initiateMpesaStkPush, normalizeKenyanPhone, hashMpesaCallbackToken, queryMpesaStk } from "@/app/lib/server/mpesa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_LIVE_TEST_KES = 100;
const ADMIN_TEST_COOLDOWN_MS = 2 * 60 * 1000;
const MAX_TESTS_PER_UTC_DAY = 5;

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    const config = getMpesaConfig();
    const body = await req.json().catch(() => null);
    if (!body || body.confirmLiveCharge !== true) {
      return NextResponse.json({ error: "Explicit live-charge confirmation is required." }, { status: 400 });
    }
    const amountKes = Number(body.amountKes);
    if (!Number.isSafeInteger(amountKes) || amountKes < Math.max(10, config.minAmountKes) || amountKes > Math.min(MAX_LIVE_TEST_KES, config.maxAmountKes)) {
      return NextResponse.json({ error: "Live test amount must be between KES 10 and KES 100." }, { status: 400 });
    }
    const phone = normalizeKenyanPhone(body.phoneNumber);
    const db = getAdminFirestore();
    const testId = randomUUID();
    const callbackToken = randomBytes(32).toString("base64url");
    const now = Date.now();
    const testRef = db.collection("adminMpesaTests").doc(testId);
    const callbackRef = db.collection("adminMpesaTestCallbacks").doc(hashMpesaCallbackToken(callbackToken));
    const rateLimitRef = db.collection("adminMpesaTestRateLimits").doc(admin.uid);

    await db.runTransaction(async tx => {
      const rateLimitSnap = await tx.get(rateLimitRef);
      const rateLimit = rateLimitSnap.data() || {};
      const sameDay = rateLimit.day === new Date(now).toISOString().slice(0, 10);
      const dailyCount = sameDay ? Number(rateLimit.dailyCount || 0) : 0;
      const lastPromptAt = Number(rateLimit.lastPromptAt || 0);
      if (lastPromptAt && now - lastPromptAt < ADMIN_TEST_COOLDOWN_MS) throw new Error("ADMIN_MPESA_TEST_COOLDOWN");
      if (dailyCount >= MAX_TESTS_PER_UTC_DAY) throw new Error("ADMIN_MPESA_TEST_DAILY_LIMIT");
      tx.set(rateLimitRef, { day: new Date(now).toISOString().slice(0, 10), dailyCount: dailyCount + 1, lastPromptAt: now, updatedAt: now }, { merge: true });
      tx.create(testRef, {
        id: testId,
        status: "Initiating",
        environment: config.environment,
        amountKes,
        phoneLast4: phone.slice(-4),
        initiatedBy: admin.uid,
        createdAt: now,
        updatedAt: now,
        walletCredit: false,
      });
      tx.create(callbackRef, { testId, createdAt: now });
    });

    try {
      const provider = await initiateMpesaStkPush({
        phone,
        amountKes,
        callbackToken,
        accountReference: "VBADMINTEST",
        description: "Admin live test",
        callbackPath: "/api/admin/mpesa-test/callback",
      });
      await testRef.update({
        status: "PromptSent",
        merchantRequestId: provider.merchantRequestId,
        checkoutRequestId: provider.checkoutRequestId,
        providerMessage: provider.customerMessage.slice(0, 160),
        updatedAt: Date.now(),
      });
      return NextResponse.json({
        ok: true,
        testId,
        status: "PromptSent",
        amountKes,
        phoneLast4: phone.slice(-4),
        environment: config.environment,
        message: provider.customerMessage,
        walletCredit: false,
      }, { status: 202, headers: { "Cache-Control": "no-store" } });
    } catch (providerError) {
      console.error("[Admin M-Pesa live test initiation]", providerError);
      await testRef.update({
        status: "InitiationFailed",
        error: "Safaricom did not accept or confirm the test prompt.",
        updatedAt: Date.now(),
      });
      return NextResponse.json({ error: "Safaricom did not accept or confirm the live test prompt.", testId }, { status: 502 });
    }
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "ADMIN_MPESA_TEST_COOLDOWN") return NextResponse.json({ error: "Wait two minutes between live STK test prompts." }, { status: 429 });
    if (error instanceof Error && error.message === "ADMIN_MPESA_TEST_DAILY_LIMIT") return NextResponse.json({ error: "The daily limit of five live STK test prompts has been reached." }, { status: 429 });
    console.error("[Admin M-Pesa live test]", error);
    if (error instanceof Error && error.message.startsWith("Enter a valid Kenyan")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const message = error instanceof Error && /MPESA_|Daraja|Safaricom authentication|shortcode|exchange rate|HTTPS/i.test(error.message)
      ? "M-Pesa configuration or Daraja authentication failed. No successful prompt was confirmed."
      : "The live M-Pesa test could not be started.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const testId = req.nextUrl.searchParams.get("testId") || "";
    if (!/^[0-9a-f-]{36}$/i.test(testId)) {
      return NextResponse.json({ error: "A valid test reference is required." }, { status: 400 });
    }
    const db = getAdminFirestore();
    const testRef = db.collection("adminMpesaTests").doc(testId);
    const snap = await testRef.get();
    if (!snap.exists) return NextResponse.json({ error: "Test record not found." }, { status: 404 });
    const record = snap.data() || {};
    let status = String(record.status || "Unknown");
    let resultCode = record.providerResultCode == null ? null : String(record.providerResultCode);
    let resultDescription = record.providerResultDescription ? String(record.providerResultDescription) : null;

    if (record.checkoutRequestId && !["PaidNoWalletCredit", "Cancelled", "TimedOut", "InitiationFailed"].includes(status)) {
      const provider = await queryMpesaStk(String(record.checkoutRequestId));
      resultCode = provider.ResultCode == null ? null : String(provider.ResultCode);
      resultDescription = String(provider.ResultDesc || provider.ResponseDescription || "Safaricom has not returned a final result.").slice(0, 240);
      if (resultCode === "0") status = "PaidNoWalletCredit";
      else if (resultCode === "1032") status = "Cancelled";
      else if (resultCode === "1037") status = "TimedOut";
      else status = "Processing";
      await testRef.update({
        status,
        providerResultCode: resultCode,
        providerResultDescription: resultDescription,
        lastQueriedAt: Date.now(),
        updatedAt: Date.now(),
      });
    }

    const latest = (await testRef.get()).data() || record;
    return NextResponse.json({
      ok: true,
      test: {
        id: testId,
        status: String(latest.status || status),
        amountKes: Number(latest.amountKes || 0),
        phoneLast4: String(latest.phoneLast4 || ""),
        environment: String(latest.environment || ""),
        callbackReceived: Boolean(latest.callbackReceivedAt),
        providerResultCode: latest.providerResultCode == null ? resultCode : String(latest.providerResultCode),
        providerResultDescription: latest.providerResultDescription ? String(latest.providerResultDescription) : resultDescription,
        createdAt: Number(latest.createdAt || 0),
        walletCredit: false,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Admin M-Pesa live test status]", error);
    return NextResponse.json({ error: "Could not query the Safaricom test status." }, { status: 503 });
  }
}
