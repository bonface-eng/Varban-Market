import { NextRequest, NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import { verifyUser, AuthError } from '@/app/lib/server/verify-admin';
import { getAdminDocument, setAdminDocument, isAdminFirestoreConfigured } from '@/app/lib/server/firestore-admin-rest';

export const runtime = 'nodejs';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_PHONE_NUMBER;

function validPhone(value: unknown): value is string {
  return typeof value === 'string' && /^\+[1-9]\d{7,14}$/.test(value);
}

export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req, { allowUnverified: true });
    if (!isAdminFirestoreConfigured()) return NextResponse.json({ error: 'Phone verification service is not configured.' }, { status: 503 });
    const body = await req.json();
    const phoneNumber = body?.phoneNumber;

    if (!validPhone(phoneNumber)) {
      return NextResponse.json({ error: 'Use an international phone number in E.164 format.' }, { status: 400 });
    }
    if (!accountSid || !authToken || !fromNumber) {
      return NextResponse.json({ error: 'SMS verification is not configured.' }, { status: 503 });
    }

    const otpPath = `otp_codes/${uid}`;
    const previous = await getAdminDocument(otpPath);
    const lastSent = previous ? Date.parse(previous.timestamp || '') : 0;
    if (Number.isFinite(lastSent) && Date.now() - lastSent < 60_000) {
      return NextResponse.json({ error: 'Please wait before requesting another code.' }, { status: 429 });
    }

    const otpCode = randomInt(100000, 1000000).toString();
    const expiry = new Date(Date.now() + 5 * 60_000).toISOString();
    const authHeader = 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const params = new URLSearchParams({
      Body: `Your Varban Markets verification code is ${otpCode}. It expires in 5 minutes. Do not share this code.`,
      From: fromNumber,
      To: phoneNumber,
    });

    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: authHeader, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
      cache: 'no-store',
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      console.error('[OTP SEND] Twilio rejected request:', response.status, err.code);
      return NextResponse.json({ error: 'Could not send verification code.' }, { status: 502 });
    }

    await setAdminDocument(otpPath, {
      code: otpCode,
      phoneNumber,
      expiry,
      timestamp: new Date().toISOString(),
      attempts: 0,
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[OTP SEND FAILURE]:', error);
    return NextResponse.json({ error: 'Verification transmission failed.' }, { status: 500 });
  }
}
