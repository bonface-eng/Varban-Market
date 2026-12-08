import { NextRequest, NextResponse } from 'next/server';
import { verifyUser, AuthError } from '@/app/lib/server/verify-admin';
import { getAdminDocument, updateAdminDocument, deleteAdminDocument, isAdminFirestoreConfigured } from '@/app/lib/server/firestore-admin-rest';

export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req, { allowUnverified: true });
    if (!isAdminFirestoreConfigured()) return NextResponse.json({ error: 'Phone verification service is not configured.' }, { status: 503 });
    const body = await req.json();
    const phoneNumber = body?.phoneNumber;
    const code = typeof body?.code === 'string' ? body.code : '';

    if (typeof phoneNumber !== 'string' || !/^\+[1-9]\d{7,14}$/.test(phoneNumber) || !/^\d{6}$/.test(code)) {
      return NextResponse.json({ error: 'Enter a valid phone number and six-digit code.' }, { status: 400 });
    }

    const otpPath = `otp_codes/${uid}`;
    const data = await getAdminDocument(otpPath);
    if (!data) {
      return NextResponse.json({ error: 'No active verification session detected.' }, { status: 400 });
    }

    if (data.phoneNumber !== phoneNumber) {
      return NextResponse.json({ error: 'The phone number does not match the number that received the code.' }, { status: 400 });
    }

    const expiry = Date.parse(data.expiry);
    if (!Number.isFinite(expiry) || Date.now() > expiry) {
      await deleteAdminDocument(otpPath);
      return NextResponse.json({ error: 'The verification code has expired.' }, { status: 400 });
    }

    const attempts = Number(data.attempts || 0);
    if (attempts >= 5) {
      await deleteAdminDocument(otpPath);
      return NextResponse.json({ error: 'Too many incorrect attempts. Request a new code.' }, { status: 429 });
    }

    if (data.code !== code) {
      await updateAdminDocument(otpPath, { attempts: attempts + 1 }, ['attempts']);
      return NextResponse.json({ error: 'Invalid verification code.' }, { status: 400 });
    }

    const verifiedAt = new Date().toISOString();
    await updateAdminDocument(`users/${uid}`, {
      status: { phoneVerified: true, phoneVerifiedAt: verifiedAt },
      profile: { phone: phoneNumber },
    }, ['status.phoneVerified', 'status.phoneVerifiedAt', 'profile.phone']);
    await deleteAdminDocument(otpPath);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[OTP VERIFY FAILURE]:', error);
    return NextResponse.json({ error: 'Verification validation failed.' }, { status: 500 });
  }
}
