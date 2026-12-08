import { createSign, createPrivateKey, createHash, randomUUID } from "node:crypto";
import { firebaseConfig } from "@/firebase/config";

type JsonMap = Record<string, any>;

let cachedToken: { value: string; expiresAt: number } | null = null;

function serviceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");
  const parsed = JSON.parse(raw);
  if (!parsed.client_email || !parsed.private_key || !parsed.project_id) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is incomplete.");
  }
  if (parsed.project_id !== firebaseConfig.projectId) {
    throw new Error("Firebase service account project does not match the application.");
  }
  const privateKey = String(parsed.private_key).replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n");
  createPrivateKey(privateKey);
  return { ...parsed, private_key: privateKey } as { client_email: string; private_key: string; project_id: string };
}

export function isAdminFirestoreConfigured(): boolean {
  try {
    serviceAccount();
    return true;
  } catch {
    return false;
  }
}

function base64url(value: string) {
  return Buffer.from(value).toString("base64url");
}

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const account = serviceAccount();
  const now = Math.floor(Date.now() / 1000);
  const unsigned = [
    base64url(JSON.stringify({ alg: "RS256", typ: "JWT" })),
    base64url(JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/datastore",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })),
  ].join(".");
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const assertion = unsigned + "." + signer.sign(account.private_key, "base64url");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not obtain Firebase service access token.");
  const result = await response.json();
  cachedToken = { value: result.access_token, expiresAt: Date.now() + Number(result.expires_in || 3600) * 1000 };
  return cachedToken.value;
}

function encodeValue(value: any): any {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
  if (typeof value === "object") return { mapValue: { fields: encodeFields(value) } };
  throw new Error("Unsupported Firestore value.");
}

function encodeFields(data: JsonMap) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeValue(value)]));
}

function decodeValue(value: any): any {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decodeValue);
  if ("mapValue" in value) return decodeFields(value.mapValue.fields || {});
  return null;
}

function decodeFields(fields: JsonMap = {}) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decodeValue(value)]));
}

function documentsUrl(path = "") {
  return `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents${path ? "/" + path.replace(/^\/+/, "") : ""}`;
}

async function request(path: string, init: RequestInit = {}) {
  const token = await accessToken();
  const response = await fetch(documentsUrl(path), {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Firestore service request failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  const responseText = await response.text();
  if (!responseText) return null;
  return JSON.parse(responseText);
}

export async function getAdminDocument(path: string): Promise<JsonMap | null> {
  try {
    const result = await request(path);
    return decodeFields(result.fields || {});
  } catch (error: any) {
    if (String(error.message).includes("(404)")) return null;
    throw error;
  }
}

export async function setAdminDocument(path: string, data: JsonMap): Promise<void> {
  const existing = await getAdminDocument(path);
  if (existing) {
    await request(path, { method: "PATCH", body: JSON.stringify({ fields: encodeFields(data) }) });
    return;
  }
  const separator = path.lastIndexOf("/");
  if (separator < 1) throw new Error("A document path is required.");
  const collectionPath = path.slice(0, separator);
  const documentId = path.slice(separator + 1);
  await request(collectionPath + "?documentId=" + encodeURIComponent(documentId), {
    method: "POST",
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
}

export async function updateAdminDocument(path: string, data: JsonMap, fieldPaths: string[]): Promise<void> {
  const query = fieldPaths.map(p => "updateMask.fieldPaths=" + encodeURIComponent(p)).join("&");
  await request(path + "?" + query, { method: "PATCH", body: JSON.stringify({ fields: encodeFields(data) }) });
}

export async function createAdminDocument(collectionPath: string, data: JsonMap): Promise<string> {
  const result = await request(collectionPath, { method: "POST", body: JSON.stringify({ fields: encodeFields(data) }) });
  return String(result.name || "").split("/").pop() || "";
}

export async function deleteAdminDocument(path: string): Promise<void> {
  await request(path, { method: "DELETE" });
}


/**
 * Atomically records a single admin decision against a user transaction.
 * The deterministic marker document makes duplicate or racing decisions fail
 * as one atomic commit rather than applying a second balance mutation.
 */
export async function commitAdminLedgerAction(input: {
  transactionPath: string;
  userId: string;
  transactionId: string;
  status: string;
  actionType: string;
  adminEmail: string;
  amountDelta?: number;
}): Promise<void> {
  const amountDelta = input.amountDelta || 0;
  if (!Number.isFinite(amountDelta)) throw new Error("Invalid ledger adjustment.");
  const token = await accessToken();
  const projectBase = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
  const markerId = createHash("sha256").update(input.transactionPath).digest("hex");
  const markerName = `${projectBase}/adminLedgerActions/${markerId}`;
  const transactionName = `${projectBase}/${input.transactionPath}`;
  const userName = `${projectBase}/users/${input.userId}`;
  const auditName = `${projectBase}/adminLogs/${randomUUID()}`;
  const writes: any[] = [
    {
      update: {
        name: transactionName,
        fields: encodeFields({ status: input.status, adminReviewedAt: new Date(), adminReviewedBy: input.adminEmail }),
      },
      updateMask: { fieldPaths: ["status", "adminReviewedAt", "adminReviewedBy"] },
      currentDocument: { exists: true },
    },
    {
      update: {
        name: markerName,
        fields: encodeFields({ transactionPath: input.transactionPath, actionType: input.actionType, adminEmail: input.adminEmail, createdAt: new Date() }),
      },
      currentDocument: { exists: false },
    },
    {
      update: {
        name: auditName,
        fields: encodeFields({
          category: "ledger",
          timestamp: new Date(),
          adminEmail: input.adminEmail,
          actionType: input.actionType,
          targetUser: input.userId,
          details: { transactionId: input.transactionId, amountDelta },
          status: "success",
        }),
      },
      currentDocument: { exists: false },
    },
  ];
  if (amountDelta !== 0) {
    writes.splice(1, 0, {
      transform: {
        document: userName,
        fieldTransforms: [
          { fieldPath: "balance", increment: { doubleValue: amountDelta } },
          { fieldPath: "equity", increment: { doubleValue: amountDelta } },
        ],
      },
    });
  }
  const response = await fetch(projectBase + ":commit", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ writes }),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    if (response.status === 409 || response.status === 400) {
      throw new Error("This transaction has already been reviewed or its state changed.");
    }
    throw new Error(`Atomic ledger commit failed (${response.status}): ${detail.slice(0, 240)}`);
  }
}


export async function runAdminStructuredQuery(structuredQuery: JsonMap): Promise<JsonMap[]> {
  const token = await accessToken();
  const response = await fetch(documentsUrl() + ":runQuery", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Firestore admin query failed.");
  const rows = await response.json();
  return (Array.isArray(rows) ? rows : []).filter((row: any) => row.document?.fields).map((row: any) => {
    const name = String(row.document.name || "");
    return { id: name.split("/").pop() || "", ...decodeFields(row.document.fields) };
  });
}

export async function runAdminAggregation(structuredQuery: JsonMap, aggregations: JsonMap[]): Promise<JsonMap> {
  const token = await accessToken();
  const response = await fetch(documentsUrl() + ":runAggregationQuery", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredAggregationQuery: { structuredQuery, aggregations } }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Firestore admin aggregation failed.");
  const rows = await response.json();
  const fields = Array.isArray(rows) ? rows.find((row: any) => row.result?.aggregateFields)?.result?.aggregateFields : null;
  return decodeFields(fields || {});
}


export async function commitAdminRoleChange(input: {
  userId: string;
  role: "Admin" | "Trader";
  adminEmail: string;
  adminUid: string;
  previousRole: string;
}): Promise<void> {
  const token = await accessToken();
  const projectBase = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
  const userName = `${projectBase}/users/${input.userId}`;
  const auditName = `${projectBase}/adminLogs/${randomUUID()}`;
  const writes = [
    {
      update: { name: userName, fields: encodeFields({ status: { role: input.role } }) },
      updateMask: { fieldPaths: ["status.role"] },
      currentDocument: { exists: true },
    },
    {
      update: {
        name: auditName,
        fields: encodeFields({
          category: "user_management",
          timestamp: new Date(),
          adminEmail: input.adminEmail,
          adminUid: input.adminUid,
          actionType: "USER_ROLE_CHANGED",
          targetUser: input.userId,
          details: { previousRole: input.previousRole, role: input.role },
          status: "success",
        }),
      },
      currentDocument: { exists: false },
    },
  ];
  const response = await fetch(projectBase + ":commit", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ writes }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Role change and audit record could not be committed atomically.");
}


export async function commitPlatformSettings(data: JsonMap, actor: { email: string; uid: string }): Promise<void> {
  const token = await accessToken();
  const projectBase = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
  // Firestore update writes with an updateMask are upserts: they create the
  // settings document when absent and patch only the submitted fields when
  // present. Avoid read-then-write exists preconditions here; they can fail
  // when a settings document is first created or concurrently initialized.
  const writes: any[] = [
    {
      update: {
        name: `${projectBase}/settings/platform`,
        fields: encodeFields(data),
      },
      updateMask: { fieldPaths: Object.keys(data) },
    },
    {
      update: {
        name: `${projectBase}/adminLogs/${randomUUID()}`,
        fields: encodeFields({
          category: "system",
          timestamp: new Date(),
          adminEmail: actor.email,
          adminUid: actor.uid,
          actionType: "PLATFORM_SETTINGS_UPDATED",
          targetUser: "settings/platform",
          details: { changedFields: Object.keys(data) },
          status: "success",
        }),
      },
      currentDocument: { exists: false },
    },
  ];
  if (typeof data.maintenanceMode === "boolean") {
    writes.push({
      update: {
        name: `${projectBase}/settings/market_controls`,
        fields: encodeFields({ maintenanceMode: data.maintenanceMode }),
      },
      updateMask: { fieldPaths: ["maintenanceMode"] },
    });
  }
  const response = await fetch(projectBase + ":commit", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ writes }),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("[Platform settings commit] Firestore rejected atomic settings/audit write:", response.status, detail.slice(0, 500));
    throw new Error("Platform settings and trading controls could not be saved atomically.");
  }
}


export async function commitMarketControlChange(input: {
  data: JsonMap;
  actor: { email: string; uid: string };
  actionType: string;
  details: JsonMap;
}): Promise<void> {
  const controls = await getAdminDocument("settings/market_controls");
  const token = await accessToken();
  const projectBase = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
  const writes = [
    {
      update: {
        name: `${projectBase}/settings/market_controls`,
        fields: encodeFields(input.data),
      },
      updateMask: { fieldPaths: Object.keys(input.data) },
      currentDocument: { exists: Boolean(controls) },
    },
    {
      update: {
        name: `${projectBase}/adminLogs/${randomUUID()}`,
        fields: encodeFields({
          category: "market",
          timestamp: new Date(),
          adminEmail: input.actor.email,
          adminUid: input.actor.uid,
          actionType: input.actionType,
          targetUser: "settings/market_controls",
          details: input.details,
          status: "success",
        }),
      },
      currentDocument: { exists: false },
    },
  ];
  const response = await fetch(projectBase + ":commit", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ writes }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Market control and audit event could not be committed atomically.");
}
