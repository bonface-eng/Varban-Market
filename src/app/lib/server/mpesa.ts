import "server-only";
import { createHash } from "node:crypto";

export type MpesaEnvironment = "sandbox" | "production";

export interface MpesaConfig {
  environment: MpesaEnvironment;
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  partyB: string;
  passkey: string;
  callbackBaseUrl: string;
  transactionType: "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";
  accountReference: string;
  kesPerUsd: number;
  minAmountKes: number;
  maxAmountKes: number;
}

type JsonObject = Record<string, unknown>;

let tokenCache: { token: string; expiresAt: number; environment: MpesaEnvironment; keyFingerprint: string } | null = null;

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required server configuration: ${name}`);
  return value;
}

export function getMpesaConfig(): MpesaConfig {
  const environment = required("MPESA_ENVIRONMENT").toLowerCase();
  if (environment !== "sandbox" && environment !== "production") {
    throw new Error("MPESA_ENVIRONMENT must be sandbox or production.");
  }
  if (process.env.VERCEL_ENV === "production" && environment !== "production") {
    throw new Error("Sandbox M-Pesa credentials cannot be used in a production deployment.");
  }

  const callbackBaseUrl = required("MPESA_CALLBACK_BASE_URL").replace(/\/$/, "");
  let callbackUrl: URL;
  try { callbackUrl = new URL(callbackBaseUrl); } catch { throw new Error("MPESA_CALLBACK_BASE_URL must be a valid absolute URL."); }
  if (callbackUrl.protocol !== "https:" || callbackUrl.username || callbackUrl.password) {
    throw new Error("MPESA_CALLBACK_BASE_URL must use HTTPS and must not contain credentials.");
  }

  const transactionType = (process.env.MPESA_TRANSACTION_TYPE || "CustomerPayBillOnline").trim();
  if (transactionType !== "CustomerPayBillOnline" && transactionType !== "CustomerBuyGoodsOnline") {
    throw new Error("MPESA_TRANSACTION_TYPE must be CustomerPayBillOnline or CustomerBuyGoodsOnline.");
  }

  const kesPerUsd = Number(required("MPESA_KES_PER_USD"));
  if (!Number.isFinite(kesPerUsd) || kesPerUsd <= 0 || kesPerUsd > 1000) {
    throw new Error("MPESA_KES_PER_USD must be a valid positive exchange rate.");
  }
  const minAmountKes = Number(process.env.MPESA_MIN_AMOUNT_KES || 10);
  const maxAmountKes = Number(process.env.MPESA_MAX_AMOUNT_KES || 250000);
  if (!Number.isInteger(minAmountKes) || minAmountKes < 1 || !Number.isInteger(maxAmountKes) || maxAmountKes < minAmountKes || maxAmountKes > 250000) {
    throw new Error("M-Pesa amount limits are invalid.");
  }

  const shortcode = required("MPESA_SHORTCODE");
  if (!/^\d{5,7}$/.test(shortcode)) throw new Error("MPESA_SHORTCODE must contain 5 to 7 digits.");
  const partyB = transactionType === "CustomerBuyGoodsOnline"
    ? required("MPESA_TILL_NUMBER")
    : shortcode;
  if (!/^\d{5,7}$/.test(partyB)) throw new Error("MPESA_TILL_NUMBER must contain 5 to 7 digits.");

  return {
    environment: environment as MpesaEnvironment,
    baseUrl: environment === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke",
    consumerKey: required("MPESA_CONSUMER_KEY"),
    consumerSecret: required("MPESA_CONSUMER_SECRET"),
    shortcode,
    partyB,
    passkey: required("MPESA_PASSKEY"),
    callbackBaseUrl,
    transactionType: transactionType as MpesaConfig["transactionType"],
    accountReference: (process.env.MPESA_ACCOUNT_REFERENCE || "VARBAN").slice(0, 12),
    kesPerUsd,
    minAmountKes,
    maxAmountKes,
  };
}

export function normalizeKenyanPhone(input: unknown): string {
  const digits = String(input ?? "").replace(/\D/g, "");
  let normalized = digits;
  if (digits.length === 10 && digits.startsWith("0")) normalized = "254" + digits.slice(1);
  else if (digits.length === 9 && /^[17]/.test(digits)) normalized = "254" + digits;
  if (!/^254[17]\d{8}$/.test(normalized)) throw new Error("Enter a valid Kenyan Safaricom mobile number.");
  return normalized;
}

export function formatDarajaTimestamp(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
}

function stkPassword(config: MpesaConfig, timestamp: string) {
  return Buffer.from(config.shortcode + config.passkey + timestamp).toString("base64");
}

async function getAccessToken(config: MpesaConfig): Promise<string> {
  const keyFingerprint = createHash("sha256").update(config.consumerKey).digest("hex");
  if (tokenCache && tokenCache.environment === config.environment && tokenCache.keyFingerprint === keyFingerprint && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token;
  }
  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString("base64");
  const response = await fetch(`${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    method: "GET",
    headers: { Authorization: `Basic ${credentials}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => ({})) as JsonObject;
  if (!response.ok || typeof body.access_token !== "string") {
    throw new Error("Safaricom authentication failed. Check the Daraja environment and credentials.");
  }
  const expiresIn = Math.max(60, Number(body.expires_in || 3599));
  tokenCache = { token: body.access_token, expiresAt: Date.now() + expiresIn * 1000, environment: config.environment, keyFingerprint };
  return body.access_token;
}

async function darajaPost(config: MpesaConfig, path: string, payload: JsonObject): Promise<JsonObject> {
  const token = await getAccessToken(config);
  const response = await fetch(`${config.baseUrl}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const body = await response.json().catch(() => ({})) as JsonObject;
  if (!response.ok) {
    const message = typeof body.errorMessage === "string" ? body.errorMessage : "Safaricom could not process the request.";
    throw new Error(message.slice(0, 240));
  }
  return body;
}

export async function initiateMpesaStkPush(input: {
  phone: string;
  amountKes: number;
  callbackToken: string;
  accountReference: string;
  description: string;
  callbackPath?: string;
}) {
  const config = getMpesaConfig();
  const timestamp = formatDarajaTimestamp();
  const callbackUrl = new URL(input.callbackPath || "/api/payments/mpesa/callback", config.callbackBaseUrl);
  callbackUrl.searchParams.set("token", input.callbackToken);
  const body = await darajaPost(config, "/mpesa/stkpush/v1/processrequest", {
    BusinessShortCode: config.shortcode,
    Password: stkPassword(config, timestamp),
    Timestamp: timestamp,
    TransactionType: config.transactionType,
    Amount: input.amountKes,
    PartyA: input.phone,
    PartyB: config.partyB,
    PhoneNumber: input.phone,
    CallBackURL: callbackUrl.toString(),
    AccountReference: input.accountReference.slice(0, 12),
    TransactionDesc: input.description.slice(0, 13),
  });
  if (String(body.ResponseCode) !== "0" || typeof body.CheckoutRequestID !== "string" || typeof body.MerchantRequestID !== "string") {
    throw new Error(typeof body.errorMessage === "string" ? body.errorMessage : "Safaricom did not accept the STK Push request.");
  }
  return {
    merchantRequestId: body.MerchantRequestID,
    checkoutRequestId: body.CheckoutRequestID,
    customerMessage: typeof body.CustomerMessage === "string" ? body.CustomerMessage : "Check your phone and enter your M-Pesa PIN.",
  };
}

export async function queryMpesaStk(checkoutRequestId: string) {
  const config = getMpesaConfig();
  const timestamp = formatDarajaTimestamp();
  return darajaPost(config, "/mpesa/stkpushquery/v1/query", {
    BusinessShortCode: config.shortcode,
    Password: stkPassword(config, timestamp),
    Timestamp: timestamp,
    CheckoutRequestID: checkoutRequestId,
  });
}

export function hashMpesaCallbackToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function isMpesaConfigured() {
  try { getMpesaConfig(); return true; } catch { return false; }
}
