import { NextRequest, NextResponse } from 'next/server';
import { CopyObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { r2Client, R2_BUCKET_NAME, R2_CONFIGURED } from "@/app/lib/r2-service";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { isSafeStoragePath } from "@/app/lib/server/storage-path";

const copySource = (key: string) =>
  encodeURIComponent(`${R2_BUCKET_NAME}/${key}`).replace(/%2F/gi, "/");

/** Admin-only rename implemented as a paginated copy-then-delete operation. */
export async function POST(req: NextRequest) {
  try {
    await verifyAdmin(req);
    if (!R2_CONFIGURED) return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
    const { oldPath, newPath, isFolder } = await req.json();
    if (!isSafeStoragePath(oldPath, Boolean(isFolder)) ||
        !isSafeStoragePath(newPath, Boolean(isFolder)) ||
        oldPath === newPath) {
      return NextResponse.json({ error: "Invalid source or destination path." }, { status: 400 });
    }

    if (!isFolder) {
      await r2Client.send(new CopyObjectCommand({
        Bucket: R2_BUCKET_NAME,
        CopySource: copySource(oldPath),
        Key: newPath,
      }));
      await r2Client.send(new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: oldPath }));
      return NextResponse.json({ success: true, renamed: 1 });
    }

    const oldPrefix = oldPath.endsWith("/") ? oldPath : `${oldPath}/`;
    const newPrefix = newPath.endsWith("/") ? newPath : `${newPath}/`;
    if (newPrefix.startsWith(oldPrefix)) {
      return NextResponse.json({ error: "A folder cannot be moved inside itself." }, { status: 400 });
    }

    let continuationToken: string | undefined;
    let renamed = 0;
    do {
      const page = await r2Client.send(new ListObjectsV2Command({
        Bucket: R2_BUCKET_NAME,
        Prefix: oldPrefix,
        MaxKeys: 1000,
        ...(continuationToken ? { ContinuationToken: continuationToken } : {}),
      }));
      for (const item of page.Contents || []) {
        if (!item.Key || !item.Key.startsWith(oldPrefix)) continue;
        const destinationKey = newPrefix + item.Key.slice(oldPrefix.length);
        await r2Client.send(new CopyObjectCommand({
          Bucket: R2_BUCKET_NAME,
          CopySource: copySource(item.Key),
          Key: destinationKey,
        }));
        await r2Client.send(new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: item.Key }));
        renamed += 1;
      }
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);

    return NextResponse.json({ success: true, renamed });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Storage Rename API] Failure:", error);
    return NextResponse.json({ error: "Storage could not complete the rename." }, { status: 503 });
  }
}
