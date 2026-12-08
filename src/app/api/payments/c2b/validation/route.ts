import { NextRequest, NextResponse } from "next/server";
import { getMpesaConfig } from "@/app/lib/server/mpesa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type C2BPayload = Record<string, unknown>;

function field(payload: C2BPayload, key: string): string {
  const value = payload[key];
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function reject(ResultCode: string, ResultDesc: string) {
  return NextResponse.json({ ResultCode, ResultDesc });
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json().catch(() => null) as C2BPayload | null;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return reject("C2B00016", "Rejected");
    }

    const config = getMpesaConfig();
    const shortcode = field(payload, "BusinessShortCode");
    const amount = Number(field(payload, "TransAmount"));
    const transactionId = field(payload, "TransID");
    const transactionTime = field(payload, "TransTime");
    const billReference = field(payload, "BillRefNumber");
    const phone = field(payload, "MSISDN");

    if (shortcode !== config.shortcode) return reject("C2B00015", "Rejected");
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return reject("C2B00013", "Rejected");
    if (!/^[A-Z0-9]{6,16}$/i.test(transactionId) || !/^\d{14}$/.test(transactionTime)) {
      return reject("C2B00016", "Rejected");
    }
    if (phone && !/^254\d{9}$/.test(phone)) return reject("C2B00011", "Rejected");

    const allowedReferences = (process.env.MPESA_C2B_ALLOWED_REFERENCES || "")
      .split(",").map(value => value.trim().toUpperCase()).filter(Boolean);
    if (allowedReferences.length && !allowedReferences.includes(billReference.toUpperCase())) {
      return reject("C2B00012", "Rejected");
    }

    return reject("0", "Accepted");
  } catch (error) {
    console.error("[M-Pesa C2B validation]", error);
    return reject("C2B00016", "Rejected");
  }
}
