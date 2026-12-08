import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

/**
 * Airtel Money collections initiation node.
 * Returns a 501 until the provider verification and settlement logic is active.
 */
export async function POST() {
  const isConfigured = Boolean(process.env.AIRTEL_MERCHANT_ID && process.env.AIRTEL_API_KEY);
  
  if (!isConfigured) {
    return NextResponse.json(
      { error: 'Airtel Money is not configured for this environment. No payment was initiated.' },
      { status: 501 }
    );
  }

  return NextResponse.json(
    { error: 'Airtel Money payments are temporarily unavailable while we restore the secure handshake.' },
    { status: 503 }
  );
}
