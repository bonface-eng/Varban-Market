import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomInt } from 'node:crypto';
import { verifyUser, AuthError } from '@/app/lib/server/verify-admin';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_PHONE_NUMBER;
const validPhone = (value: unknown): value is string => typeof value === 'string' && /^\+[1-9]\d{7,14}$/.test(value);

export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req, { allowUnverified: true });
    const body = await req.json().catch(() => ({}));
    const phoneNumber = body?.phoneNumber;
    if (!validPhone(phoneNumber)) return NextResponse.json({ error: 'Use an international phone number in E.164 format.' }, { status: 400 });
    if (!accountSid || !authToken || !fromNumber) return NextResponse.json({ error: 'SMS verification is not configured.' }, { status: 503 });

    const supabase = createAdminClient();
    const { data: previous, error: readError } = await supabase.from('account_phone_otp').select('created_at').eq('user_id', uid).maybeSingle();
    if (readError) throw readError;
    if (previous && Date.now() - Date.parse(previous.created_at) < 60_000) return NextResponse.json({ error: 'Please wait before requesting another code.' }, { status: 429 });

    const otpCode = randomInt(100000, 1000000).toString();
    const expiry = new Date(Date.now() + 5 * 60_000).toISOString();
    const authHeader = 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const params = new URLSearchParams({ Body: `Your Skydale Global Market verification code is ${otpCode}. It expires in 5 minutes. Do not share this code.`, From: fromNumber, To: phoneNumber });
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, { method: 'POST', headers: { Authorization: authHeader, 'Content-Type': 'application/x-www-form-urlencoded' }, body: params.toString(), cache: 'no-store' });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      console.error('[OTP SEND] Twilio rejected request:', response.status, err.code);
      return NextResponse.json({ error: 'Could not send verification code.' }, { status: 502 });
    }
    const { error } = await supabase.from('account_phone_otp').upsert({ user_id: uid, phone_number: phoneNumber, code_hash: createHash('sha256').update(otpCode).digest('hex'), expires_at: expiry, created_at: new Date().toISOString(), attempts: 0 }, { onConflict: 'user_id' });
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[OTP SEND FAILURE]:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Verification transmission failed.' }, { status: 500 });
  }
}
