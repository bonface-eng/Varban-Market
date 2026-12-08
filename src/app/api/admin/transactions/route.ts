import { NextRequest, NextResponse } from "next/server";
import { FieldPath, Timestamp, type Query } from "firebase-admin/firestore";
import { verifyAdmin, AuthError } from "@/app/lib/server/verify-admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { recordFirestoreUsage } from "@/app/lib/server/firestore-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;
const WITHDRAWAL_TYPES = ["Withdrawal", "Crypto Withdrawal"];
const DEPOSIT_TYPES = ["Deposit", "Crypto Deposit"];
const SUCCESS = ["Paid", "Successful", "Completed", "Payout Completed", "Confirmed"];
const FAILED = ["Rejected", "Failed", "Refunded", "Payout Failed", "Payout Reconciliation Required", "Payout Setup Failed", "Cancelled", "Canceled"];
const PENDING = ["Pending Verification", "Approved", "Payout Processing", "Pending Automatic Dispatch", "Pending", "Pending Confirmation", "Pending Review", "Awaiting Verification", "Under Review"];

function decodeCursor(raw: string | null) {
  if (!raw) return null;
  if (raw.length > 2048) throw new Error("INVALID_CURSOR");
  try {
    const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (!Number.isSafeInteger(value.ms) || value.ms < 0 ||
        !["timestamp", "number"].includes(value.kind) || typeof value.path !== "string" ||
        !/^users\/[A-Za-z0-9_-]{1,128}\/transactions\/[A-Za-z0-9_-]{1,128}$/.test(value.path)) {
      throw new Error("INVALID_CURSOR");
    }
    return value as { ms: number; kind: "timestamp" | "number"; path: string };
  } catch {
    throw new Error("INVALID_CURSOR");
  }
}

export async function GET(req: NextRequest) {
  try {
    await verifyAdmin(req);
    const params = req.nextUrl.searchParams;
    const view = params.get("view") || "ledger";
    const status = (params.get("status") || "ALL").toUpperCase();
    const type = params.get("type") || "ALL";
    if (!["ledger", "withdrawals", "deposits"].includes(view) ||
        !["ALL", "PENDING", "SUCCESSFUL", "FAILED"].includes(status) ||
        !["ALL", "Deposit", "Crypto Deposit", "Withdrawal", "Crypto Withdrawal"].includes(type)) {
      return NextResponse.json({ error: "Invalid transaction filters." }, { status: 400 });
    }
    const cursor = decodeCursor(params.get("cursor"));
    const db = getAdminFirestore();
    let query: Query = db.collectionGroup("transactions");
    if (view === "withdrawals") query = query.where("type", "in", WITHDRAWAL_TYPES);
    else if (view === "deposits") query = query.where("type", "in", DEPOSIT_TYPES);
    else if (type !== "ALL") query = query.where("type", "==", type);
    if (status !== "ALL") {
      const statuses = status === "SUCCESSFUL" ? SUCCESS : status === "FAILED" ? FAILED : PENDING;
      query = query.where("status", "in", statuses);
    }
    query = query.orderBy("timestamp", "desc").orderBy(FieldPath.documentId(), "desc");
    if (cursor) {
      const cursorRef = db.doc(cursor.path);
      query = query.startAfter(cursor.kind === "timestamp" ? Timestamp.fromMillis(cursor.ms) : cursor.ms, cursorRef);
    }
    const snapshot = await query.limit(PAGE_SIZE + 1).get();
    const hasMore = snapshot.docs.length > PAGE_SIZE;
    const page = snapshot.docs.slice(0, PAGE_SIZE);
    const userIds = [...new Set(page.map(doc => doc.ref.parent.parent?.id).filter((uid): uid is string => !!uid))];
    const userRefs = userIds.map(uid => db.doc(`users/${uid}`));
    const profiles = userRefs.length ? await db.getAll(...userRefs) : [];
    const profileMap = new Map(profiles.map(profile => {
      const data = profile.data() || {};
      const fullName = data.profile?.fullName ||
        [data.profile?.firstName, data.profile?.lastName].filter(Boolean).join(" ") || "";
      return [profile.id, { full_name: fullName, email: String(data.profile?.email || "") }] as const;
    }));
    const rows = page.map(doc => {
      const data = doc.data() || {};
      const uid = doc.ref.parent.parent?.id || "";
      const timestamp = data.timestamp;
      const createdAt = typeof timestamp?.toMillis === "function" ? timestamp.toMillis() :
        typeof timestamp === "number" ? timestamp : Date.parse(String(timestamp || "")) || 0;
      return {
        id: doc.id, user_id: uid, ref: String(data.ref || ""), type: String(data.type || ""),
        asset: String(data.asset || ""), amount: Number(data.amount) || 0, status: String(data.status || ""),
        created_at: createdAt,
        profiles: profileMap.get(uid) || { full_name: "", email: "" },
        meta_data: {
          txHash: data.txHash, destinationAddress: data.destinationAddress, tokenContract: data.tokenContract, amountUsdt: data.amountUsdt, blockchain: data.blockchain, accountNumber: data.accountNumber,
          payoutPhone: data.payoutPhone, payoutAddress: data.payoutAddress, payoutAmountKes: data.payoutAmountKes,
          exchangeRateKesPerUsd: data.exchangeRateKesPerUsd, payoutState: data.payoutState,
          method: data.method, provider: data.provider, network: data.network, settlementDueAt: data.settlementDueAt,
          transactionHash: data.transactionHash,
        },
      };
    });
    await recordFirestoreUsage(db, { operation: "admin.transactions.page", reads: snapshot.size + profiles.length, metadata: { view, status, pageSize: page.length } });
    const last = page[page.length - 1];
    const lastTimestamp = last?.get("timestamp");
    const lastMs = typeof lastTimestamp?.toMillis === "function" ? lastTimestamp.toMillis() :
      typeof lastTimestamp === "number" ? lastTimestamp : Date.parse(String(lastTimestamp || "")) || 0;
    const nextCursor = hasMore && last ? Buffer.from(JSON.stringify({
      ms: lastMs, kind: typeof lastTimestamp?.toMillis === "function" ? "timestamp" : "number", path: last.ref.path,
    })).toString("base64url") : null;
    return NextResponse.json({ rows, nextCursor, hasMore, pageSize: PAGE_SIZE }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "INVALID_CURSOR") {
      return NextResponse.json({ error: "Invalid pagination cursor." }, { status: 400 });
    }
    console.error("[Admin transaction page]", error);
    return NextResponse.json({ error: "Transactions could not be loaded." }, { status: 503 });
  }
}
