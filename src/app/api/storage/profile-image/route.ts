import { NextRequest, NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { r2Client, R2_BUCKET_NAME, R2_CONFIGURED } from "@/app/lib/r2-service";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req);
    if (!R2_CONFIGURED) return NextResponse.json({ error: "Private file storage is not configured." }, { status: 503 });

    const key = req.nextUrl.searchParams.get("key") || "";
    const expectedPrefix = `users/${uid}/profile/`;
    if (!key.startsWith(expectedPrefix) || key.includes("..") || key.includes("\\") || key.length > 512) {
      return NextResponse.json({ error: "Profile image not found." }, { status: 404 });
    }

    const object = await r2Client.send(new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
    if (!object.Body) return NextResponse.json({ error: "Profile image not found." }, { status: 404 });
    const bytes = await object.Body.transformToByteArray();
    const contentType = object.ContentType || "application/octet-stream";
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
      return NextResponse.json({ error: "Unsupported profile image." }, { status: 415 });
    }

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Profile image] Read failed:", error);
    return NextResponse.json({ error: "Profile image could not be loaded." }, { status: 404 });
  }
}
