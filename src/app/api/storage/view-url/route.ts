import { NextRequest, NextResponse } from 'next/server';
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2Client, R2_BUCKET_NAME, R2_CONFIGURED } from "@/app/lib/r2-service";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { isSafeStoragePath } from "@/app/lib/server/storage-path";

/**
 * @fileOverview Authorized View URL Generator for R2 Storage.
 * Generates temporary signed GET URLs for administrative review of KYC documents.
 * Access is restricted to entities with Admin authority (Handled by middleware or session check).
 */

export async function POST(req: NextRequest) {
  try {
    await verifyAdmin(req);
    if (!R2_CONFIGURED) return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
    const { storageKey } = await req.json();

    if (!isSafeStoragePath(storageKey, false)) {
      return NextResponse.json({ error: "Invalid storage key." }, { status: 400 });
    }

    const command = new GetObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: storageKey,
    });

    // URL valid for 15 minutes (900 seconds) for audit purposes
    const viewUrl = await getSignedUrl(r2Client, command, { expiresIn: 900 });

    return NextResponse.json({ viewUrl });

  } catch (error: any) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Storage Access Failure:", error);
    return NextResponse.json({ error: "Storage could not open this file." }, { status: 503 });
  }
}
