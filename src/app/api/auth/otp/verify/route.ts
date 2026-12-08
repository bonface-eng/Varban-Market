import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { verifyUser, AuthError } from '@/app/lib/server/verify-admin';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req, { allowUnverified: true });
    const body = await req.json().catch(() => ({}));
    const phoneNumber = body?.phoneNumber;
    const code = typeof body?.code === 'string' ? body.code : '';
    if (typeof phoneNumber !== 'string' || !/^\+[1-9]\d{7,14}$/.test(phoneNumber) || !/^\d{6}$/.test(code)) return NextResponse.json({ error: 'Enter a valid phone number and six-digit code.' }, { status: 400 });
    const supabase = createAdminClient();
    const { data, error } = await supabase.from('account_phone_otp').select('phone_number,code_hash,expires_at,attempts').eq('user_id', uid).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'No active verification session detected.' }, { status: 400 });
    if (data.phone_number !== phoneNumber) return NextResponse.json({ error: 'The phone number does not match the number that received the code.' }, { status: 400 });
    if (Date.now() > Date.parse(data.expires_at)) {
      await supabase.from('account_phone_otp').delete().eq('user_id', uid);
      return NextResponse.json({ error: 'The verification code has expired.' }, { status: 400 });
    }
    if (data.attempts >= 5) {
      await supabase.from('account_phone_otp').delete().eq('user_id', uid);
      return NextResponse.json({ error: 'Too many incorrect attempts. Request a new code.' }, { status: 429 });
    }
    const supplied = Buffer.from(createHash('sha256').update(code).digest('hex'), 'hex');
    const expected = Buffer.from(data.code_hash, 'hex');
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      await supabase.from('account_phone_otp').update({ attempts: data.attempts + 1 }).eq('user_id', uid);
      return NextResponse.json({ error: 'Invalid verification code.' }, { status: 400 });
    }
    const verifiedAt = new Date().toISOString();
    const { data: profile, error: updateError } = await supabase.from('profiles').update({ phone: phoneNumber, phone_verified: true, phone_verified_at: verifiedAt, phone_verification_disabled_at: null }).eq('id', uid).select('id').maybeSingle();
    if (updateError) throw updateError;
    if (!profile) return NextResponse.json({ error: 'Your account profile could not be found.' }, { status: 404 });
    await supabase.from('account_phone_otp').delete().eq('user_id', uid);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[OTP VERIFY FAILURE]:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Verification validation failed.' }, { status: 500 });
  }
}
