import { NextRequest, NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { r2Client, R2_BUCKET_NAME, R2_CONFIGURED } from "@/app/lib/r2-service";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BYTES = 10 * 1024 * 1024;
const PROFILE_MAX_BYTES = 5 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export async function POST(req: NextRequest) {
  try {
    const { uid } = await verifyUser(req);
    if (!R2_CONFIGURED) {
      return NextResponse.json({ error: "Private file storage is not configured. Contact support." }, { status: 503 });
    }

    const form = await req.formData();
    const file = form.get("file");
    const purpose = form.get("purpose");
    if (purpose !== "kyc" && purpose !== "profile") {
      return NextResponse.json({ error: "Invalid upload purpose." }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a valid file." }, { status: 400 });
    }

    const ext = EXT[file.type];
    if (!ext || (purpose === "profile" && !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      return NextResponse.json({ error: purpose === "profile" ? "Profile photos must be JPG, PNG or WebP." : "Only JPG, PNG, WebP or PDF files are accepted." }, { status: 400 });
    }
    const maxBytes = purpose === "profile" ? PROFILE_MAX_BYTES : MAX_BYTES;
    if (file.size <= 0 || file.size > maxBytes) {
      return NextResponse.json({ error: purpose === "profile" ? "Profile photos must be smaller than 5 MB." : "File must be between 1 byte and 10 MB." }, { status: 400 });
    }

    const base = file.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/gi, "_").slice(0, 60).toLowerCase() || "file";
    const key = purpose === "kyc"
      ? `users/${uid}/kyc/${Date.now()}_${base}.${ext}`
      : `users/${uid}/profile/${Date.now()}_${base}.${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    if (purpose === "profile") {
      const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const webp = bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
      if (!(jpeg || png || webp)) {
        return NextResponse.json({ error: "The selected file is not a valid JPG, PNG or WebP image." }, { status: 400 });
      }
    }

    await r2Client.send(new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      Body: bytes,
      ContentType: file.type,
      ContentLength: bytes.byteLength,
      CacheControl: "private, no-store",
    }));

    // The URL resolves through an authenticated route that issues a short-lived
    // signed GET. Never expose the shared KYC/profile bucket publicly.
    const photoUrl = purpose === "profile" ? `/api/storage/profile-image?key=${encodeURIComponent(key)}` : undefined;
    return NextResponse.json({ key, ...(photoUrl ? { photoUrl } : {}) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[Storage upload] Failed:", error);
    return NextResponse.json({ error: "The file could not be stored. Please retry or contact support." }, { status: 503 });
  }
}
