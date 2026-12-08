import { NextResponse } from 'next/server';

/**
 * Passkey endpoints are temporarily disabled.
 *
 * The previous implementation used a shared placeholder account and returned
 * a boolean instead of creating a Supabase Auth session. Keeping those routes
 * active would permit credential confusion and could be mistaken for login.
 * Re-enable only after server-side challenge storage, per-user credentials,
 * replay protection, and Supabase custom-token/session issuance are deployed.
 */
export async function POST() {
  return NextResponse.json(
    { error: 'Passkey sign-in is temporarily unavailable. Use your normal sign-in method.' },
    { status: 410, headers: { 'Cache-Control': 'no-store' } }
  );
}
