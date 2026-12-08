import { NextRequest, NextResponse } from 'next/server';
import { DeleteObjectsCommand, ListObjectsV2Command, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { r2Client, R2_BUCKET_NAME, R2_CONFIGURED } from "@/app/lib/r2-service";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { isSafeStoragePath } from "@/app/lib/server/storage-path";

/** Admin-only deletion with strict key validation and complete folder pagination. */
export async function POST(req: NextRequest) {
  try {
    await verifyAdmin(req);
    if (!R2_CONFIGURED) return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
    const { path, isFolder } = await req.json();
    if (!isSafeStoragePath(path, Boolean(isFolder))) {
      return NextResponse.json({ error: "Invalid storage path." }, { status: 400 });
    }

    if (!isFolder) {
      await r2Client.send(new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: path }));
      return NextResponse.json({ success: true, deleted: 1 });
    }

    const prefix = path.endsWith("/") ? path : `${path}/`;
    let continuationToken: string | undefined;
    let deleted = 0;
    do {
      const page = await r2Client.send(new ListObjectsV2Command({
        Bucket: R2_BUCKET_NAME,
        Prefix: prefix,
        MaxKeys: 1000,
        ...(continuationToken ? { ContinuationToken: continuationToken } : {}),
      }));
      const keys = (page.Contents || []).flatMap(item => item.Key ? [{ Key: item.Key }] : []);
      if (keys.length) {
        const result = await r2Client.send(new DeleteObjectsCommand({
          Bucket: R2_BUCKET_NAME,
          Delete: { Objects: keys, Quiet: true },
        }));
        if (result.Errors?.length) {
          console.error("[Storage Delete API] Partial object deletion:", result.Errors.length);
          return NextResponse.json({ error: "Some files could not be deleted. Refresh the folder and retry." }, { status: 502 });
        }
        deleted += keys.length;
      }
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);

    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Storage Delete API] Failure:", error);
    return NextResponse.json({ error: "Storage could not complete the deletion." }, { status: 503 });
  }
}
