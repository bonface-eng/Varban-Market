import "server-only";
import { createHash } from "node:crypto";
import { getMpesaConfig, type MpesaConfig } from "@/app/lib/server/mpesa";

type JsonObject = Record<string, unknown>;
let tokenCache: { token: string; expiresAt: number; key: string } | null = null;

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required B2C configuration: ${name}`);
  return value;
}

async function accessToken(config: MpesaConfig) {
  const key = createHash("sha256").update(config.consumerKey).digest("hex");
  if (tokenCache?.key === key && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.token;
  const basic = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString("base64");
  const response = await fetch(`${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` }, cache: "no-store", signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => ({})) as JsonObject;
  if (!response.ok || typeof body.access_token !== "string") throw new Error("Safaricom B2C authentication failed.");
  tokenCache = { token: body.access_token, expiresAt: Date.now() + Math.max(60, Number(body.expires_in || 3599)) * 1000, key };
  return body.access_token;
}

export function getB2CConfig() {
  if (process.env.MPESA_B2C_ENABLED !== "true") throw new Error("MPESA_B2C_ENABLED must be true before B2C payouts can be dispatched.");
  const config = getMpesaConfig();
  const initiatorName = required("MPESA_B2C_INITIATOR_NAME");
  const securityCredential = required("MPESA_B2C_SECURITY_CREDENTIAL");
  const resultUrl = new URL("/api/payments/b2c/result", config.callbackBaseUrl);
  const timeoutUrl = new URL("/api/payments/b2c/timeout", config.callbackBaseUrl);
  return { config, initiatorName, securityCredential, resultUrl: resultUrl.toString(), timeoutUrl: timeoutUrl.toString() };
}

export async function initiateMpesaB2CPayout(input: {
  amountKes: number; phone: string; resultToken: string; timeoutToken: string; remarks: string; occasion: string;
}) {
  const settings = getB2CConfig();
  const token = await accessToken(settings.config);
  const resultUrl = new URL(settings.resultUrl); resultUrl.searchParams.set("token", input.resultToken);
  const timeoutUrl = new URL(settings.timeoutUrl); timeoutUrl.searchParams.set("token", input.timeoutToken);
  const payload = {
    InitiatorName: settings.initiatorName,
    SecurityCredential: settings.securityCredential,
    CommandID: "BusinessPayment",
    Amount: input.amountKes,
    PartyA: settings.config.shortcode,
    PartyB: input.phone,
    Remarks: input.remarks.slice(0, 100),
    QueueTimeOutURL: timeoutUrl.toString(),
    ResultURL: resultUrl.toString(),
    Occasion: input.occasion.slice(0, 100),
  };
  const response = await fetch(`${settings.config.baseUrl}/mpesa/b2c/v1/paymentrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload), cache: "no-store", signal: AbortSignal.timeout(20_000),
  });
  const body = await response.json().catch(() => ({})) as JsonObject;
  if (!response.ok || String(body.ResponseCode) !== "0" ||
      typeof body.OriginatorConversationID !== "string" || typeof body.ConversationID !== "string") {
    throw new Error(typeof body.errorMessage === "string" ? body.errorMessage.slice(0, 220) : "Safaricom did not accept the B2C payout.");
  }
  return {
    originatorConversationId: body.OriginatorConversationID,
    conversationId: body.ConversationID,
    responseDescription: typeof body.ResponseDescription === "string" ? body.ResponseDescription : "Payout accepted for processing.",
  };
}

export function hashB2CToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
