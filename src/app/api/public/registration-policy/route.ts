import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * @fileOverview Public Registration Policy Node.
 * Provides the client with mandatory registration requirements (e.g., Phone OTP).
 */
export async function GET() {
  try {
    // Attempt to read from the platform settings document.
    // If the database node or service account is not yet configured, we fail gracefully.
    const db = getAdminFirestore();
    const snap = await db.doc("settings/platform").get();
    const data = snap.data() || {};
    
    return NextResponse.json({
      phoneOtpRequired: data.phoneOtpRequired === true,
    }, { 
      headers: { 
        "Cache-Control": "no-store, max-age=0",
        "Pragma": "no-cache"
      } 
    });
  } catch (error) {
    // Default to a safe state (no OTP required) if the backend is not yet ready.
    // This ensures the registration funnel remains open during initial provisioning.
    return NextResponse.json({ 
      phoneOtpRequired: false,
      status: "provisioning" 
    });
  }
}
