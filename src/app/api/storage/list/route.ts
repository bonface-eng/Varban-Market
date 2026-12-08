import { NextRequest, NextResponse } from 'next/server';
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { r2Client, R2_BUCKET_NAME, R2_CONFIGURED } from "@/app/lib/r2-service";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { isSafeStoragePrefix } from "@/app/lib/server/storage-path";

/** Admin-only, cursor-paginated listing of the private R2 bucket. */
export async function POST(req: NextRequest) {
  try {
    await verifyAdmin(req);
    if (!R2_CONFIGURED) return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
    const body = await req.json().catch(() => ({}));
    const prefix = body.prefix ?? "";
    const continuationToken = body.continuationToken;

    if (!isSafeStoragePrefix(prefix)) {
      return NextResponse.json({ error: "Invalid storage location." }, { status: 400 });
    }
    if (continuationToken !== undefined &&
        (typeof continuationToken !== "string" || continuationToken.length > 4096)) {
      return NextResponse.json({ error: "Invalid storage page token." }, { status: 400 });
    }

    const response = await r2Client.send(new ListObjectsV2Command({
      Bucket: R2_BUCKET_NAME,
      Prefix: prefix,
      Delimiter: "/",
      MaxKeys: 1000,
      ...(continuationToken ? { ContinuationToken: continuationToken } : {}),
    }));

    const folders = (response.CommonPrefixes || []).map(item => ({
      name: item.Prefix?.slice(prefix.length).replace(/\/$/, "") || "Unnamed",
      prefix: item.Prefix,
      type: "folder" as const,
    }));
    const files = (response.Contents || [])
      .filter(item => item.Key && item.Key !== prefix)
      .map(item => ({
        name: item.Key!.slice(prefix.length) || "Unnamed",
        key: item.Key,
        size: item.Size,
        lastModified: item.LastModified?.toISOString(),
        type: "file" as const,
      }));

    return NextResponse.json({
      bucketName: R2_BUCKET_NAME,
      folders,
      files,
      isTruncated: Boolean(response.IsTruncated),
      nextToken: response.IsTruncated ? response.NextContinuationToken || null : null,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[Storage List API] Failure:", error);
    return NextResponse.json({ error: "Storage is temporarily unavailable. Please retry." }, { status: 503 });
  }
}
