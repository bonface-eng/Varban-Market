import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2Client, R2_BUCKET_NAME, R2_CONFIGURED } from "@/app/lib/r2-service";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";

export const runtime = "nodejs";

/**
 * A real, disposable R2 write/read/delete check. It never touches user files
 * and removes its probe object even when verification fails.
 */
export async function POST(req: NextRequest) {
  let key: string | null = null;
  let uploaded = false;
  try {
    await verifyAdmin(req);
    if (!R2_CONFIGURED) {
      return NextResponse.json({ error: "Cloudflare R2 is not configured." }, { status: 503 });
    }

    key = `system/health-check/varban-${randomUUID()}.txt`;
    const expected = `Skydale Global Market R2 check ${Date.now()}`;
    const bytes = new TextEncoder().encode(expected);

    await r2Client.send(new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      Body: bytes,
      ContentType: "text/plain; charset=utf-8",
      ContentLength: bytes.byteLength,
    }));
    uploaded = true;

    const object = await r2Client.send(new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
    if (!object.Body) throw new Error("The uploaded test object could not be read back.");
    const actual = new TextDecoder().decode(await object.Body.transformToByteArray());
    if (actual !== expected) throw new Error("The uploaded test object did not match its original contents.");

    await r2Client.send(new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
    key = null;

    return NextResponse.json({
      success: true,
      checks: { upload: "passed", readBack: "passed", delete: "passed" },
      message: "Cloudflare R2 accepted, returned and removed a temporary test file.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[Storage Health API] Round-trip check failed:", error);
    return NextResponse.json({
      success: false,
      uploaded,
      error: "Cloudflare R2 could not complete the upload/read/delete check.",
    }, { status: 503 });
  } finally {
    if (key) {
      try {
        await r2Client.send(new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
      } catch (cleanupError) {
        console.error("[Storage Health API] Test object cleanup failed:", cleanupError);
      }
    }
  }
}
