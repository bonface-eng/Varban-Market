import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { verifyUser, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function code(length: number) {
  return Array.from({ length }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}
function accountNumber() {
  return `VRB${Array.from({ length: 10 }, () => randomInt(10)).join("")}`;
}

export async function POST(req: NextRequest) {
  try {
    const user = await verifyUser(req, { allowUnverified: true });
    const db = getAdminFirestore();
    const userRef = db.doc(`users/${user.uid}`);
    const body = await req.json().catch(() => ({}));
    const requestedCode = typeof body?.referralCode === "string"
      ? body.referralCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32)
      : "";

    let current = (await userRef.get()).data() || {};
    if (!current.accountNumber || !current.referralCode) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const number = current.accountNumber || accountNumber();
        const referral = current.referralCode || code(8);
        const accountIndex = db.doc(`accountNumberIndex/${number}`);
        const referralIndex = db.doc(`referralCodeIndex/${referral}`);
        try {
          await db.runTransaction(async tx => {
            const [userSnap, numberSnap, referralSnap] = await Promise.all([
              tx.get(userRef), tx.get(accountIndex), tx.get(referralIndex),
            ]);
            const data = userSnap.data() || {};
            if (data.accountNumber && data.referralCode) return;
            if (numberSnap.exists || referralSnap.exists) throw new Error("IDENTIFIER_COLLISION");
            tx.set(accountIndex, { uid: user.uid, createdAt: Date.now() });
            tx.set(referralIndex, { uid: user.uid, createdAt: Date.now() });
            tx.set(userRef, {
              accountNumber: number,
              referralCode: referral,
              referralCreatedAt: Date.now(),
            }, { merge: true });
          });
          current = (await userRef.get()).data() || {};
          break;
        } catch (error) {
          if (!(error instanceof Error) || error.message !== "IDENTIFIER_COLLISION") throw error;
          if (current.accountNumber || current.referralCode) throw error;
        }
      }
      if (!current.accountNumber || !current.referralCode) {
        return NextResponse.json({ error: "Could not allocate account identifiers. Please retry." }, { status: 503 });
      }
    }

    // Backfill the index for accounts created before the identity API existed.
    // Never overwrite an index owned by another account.
    await db.runTransaction(async tx => {
      const indexRef = db.doc(`referralCodeIndex/${current.referralCode}`);
      const indexSnap = await tx.get(indexRef);
      if (indexSnap.exists && indexSnap.data()?.uid !== user.uid) {
        throw new Error("REFERRAL_INDEX_CONFLICT");
      }
      if (!indexSnap.exists) {
        tx.set(indexRef, { uid: user.uid, createdAt: Date.now() });
      }
    });

    // Referral attribution is resolved and written only by the trusted server.
    // Existing attribution is immutable; a user cannot overwrite their inviter.
    const legacyCode = typeof current.referral?.referredBy === "string" ? current.referral.referredBy : "";
    const attributionCode = requestedCode || legacyCode.trim().toUpperCase();
    let referralStatus: "attributed" | "already-attributed" | "none" | "invalid" = "none";
    if (current.referredBy) {
      referralStatus = "already-attributed";
    } else if (attributionCode) {
      const referralIndex = db.doc(`referralCodeIndex/${attributionCode}`);
      await db.runTransaction(async tx => {
        const [userSnap, indexSnap] = await Promise.all([tx.get(userRef), tx.get(referralIndex)]);
        const data = userSnap.data() || {};
        if (data.referredBy) {
          referralStatus = "already-attributed";
          return;
        }
        if (!indexSnap.exists) {
          referralStatus = "invalid";
          return;
        }
        const referrerUid = indexSnap.data()?.uid;
        if (typeof referrerUid !== "string" || referrerUid === user.uid) {
          referralStatus = "invalid";
          return;
        }
        tx.set(userRef, {
          referredBy: referrerUid,
          referralCodeUsed: attributionCode,
          referralAttributedAt: Date.now(),
        }, { merge: true });
        referralStatus = "attributed";
      });
    }

    const saved = (await userRef.get()).data() || {};
    const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    return NextResponse.json({
      accountNumber: saved.accountNumber,
      referralCode: saved.referralCode,
      referralUrl: `${base.replace(/\/$/, "")}/register?ref=${encodeURIComponent(saved.referralCode)}`,
      referralStatus,
    });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[Account identity API]", error);
    return NextResponse.json({ error: "Account identity is temporarily unavailable." }, { status: 500 });
  }
}
