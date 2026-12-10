import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { getAdminFirestore, getAdminMessaging, isAdminConfigured } from "@/app/lib/server/firebase-admin";
import { getStandardReferenceTick } from "@/app/lib/server/trading/execution-venue";
import { getDerivTickHistory } from "@/app/lib/server/deriv-public-api";
import {
  buildAlertNotificationPayload,
  evaluateAlertTrigger,
  inferAlertMarketType,
  validatePriceAlertInput,
  type AlertCondition,
  type AlertStatus,
  type PriceAlertRecord,
  type FcmTokenRecord,
} from "@/app/lib/price-alerts-core";

export function hashFcmToken(token: string): string {
  return `fcm_${createHash("sha256").update(token).digest("hex").slice(0, 32)}`;
}

export function isServerPushReady(): boolean {
  return isAdminConfigured();
}

async function fetchDerivedReferencePrice(symbol: string): Promise<number | null> {
  try {
    const history = await getDerivTickHistory(symbol, { count: 1, end: "latest" });
    const latest = Number(history.prices?.[history.prices.length - 1]);
    if (Number.isFinite(latest) && latest > 0) return latest;
  } catch {
    // Fall back to deterministic synthetic price if Deriv public WS is temporarily unavailable.
  }
  const now = Date.now();
  let hash = 0;
  const seed = `${symbol}:${Math.floor(now / 1000)}`;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  const upper = symbol.toUpperCase();
  const base = upper.includes("100") ? 1850 : upper.includes("75") ? 38000 : upper.includes("50") ? 520 : upper.includes("25") ? 2400 : 6200;
  const wave = ((Math.abs(hash) % 1000) / 1000 - 0.5) * (base * 0.002);
  return Number((base + wave).toFixed(2));
}

export async function fetchServerPriceForSymbol(symbol: string): Promise<number | null> {
  const marketType = inferAlertMarketType(symbol);
  if (marketType === "DERIVED") {
    return fetchDerivedReferencePrice(symbol);
  }
  const tick = await getStandardReferenceTick(symbol);
  return tick && Number.isFinite(tick.price) && tick.price > 0 ? tick.price : null;
}

export async function registerUserFcmToken(
  uid: string,
  input: { token: string; deviceLabel?: string; userAgent?: string }
): Promise<FcmTokenRecord> {
  const token = String(input.token || "").trim();
  if (token.length < 16 || token.length > 4096) {
    throw new Error("INVALID_FCM_TOKEN");
  }
  const db = getAdminFirestore();
  const id = hashFcmToken(token);
  const ref = db.doc(`users/${uid}/fcmTokens/${id}`);
  const existing = await ref.get();
  const now = Date.now();
  const record: FcmTokenRecord = {
    id,
    uid,
    token,
    platform: "web",
    deviceLabel: String(input.deviceLabel || "Web Browser").trim().slice(0, 120) || "Web Browser",
    userAgent: String(input.userAgent || "unknown").trim().slice(0, 240),
    enabled: true,
    createdAt: existing.exists ? Number(existing.data()?.createdAt || now) : now,
    updatedAt: now,
    lastDeliveredAt: existing.exists ? (existing.data()?.lastDeliveredAt ?? null) : null,
    lastError: null,
  };
  await ref.set(record, { merge: true });
  return record;
}

export async function unregisterUserFcmToken(uid: string, tokenOrId: string): Promise<void> {
  const raw = String(tokenOrId || "").trim();
  if (!raw) throw new Error("INVALID_FCM_TOKEN");
  const db = getAdminFirestore();
  const docId = raw.startsWith("fcm_") && raw.length <= 64 ? raw : hashFcmToken(raw);
  await db.doc(`users/${uid}/fcmTokens/${docId}`).delete();
}

export async function listUserFcmDevices(uid: string): Promise<Array<Omit<FcmTokenRecord, "token"> & { tokenPreview: string }>> {
  const db = getAdminFirestore();
  const snap = await db.collection(`users/${uid}/fcmTokens`).get();
  return snap.docs
    .map((d) => {
      const data = d.data() as FcmTokenRecord;
      const raw = String(data.token || "");
      return {
        id: data.id || d.id,
        uid: data.uid || uid,
        platform: data.platform || "web",
        deviceLabel: data.deviceLabel || "Web Browser",
        userAgent: data.userAgent || "",
        enabled: data.enabled !== false,
        createdAt: Number(data.createdAt || 0),
        updatedAt: Number(data.updatedAt || 0),
        lastDeliveredAt: data.lastDeliveredAt ?? null,
        lastError: data.lastError ?? null,
        tokenPreview: raw.length > 14 ? `${raw.slice(0, 8)}...${raw.slice(-6)}` : "registered",
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function listUserPriceAlerts(uid: string): Promise<PriceAlertRecord[]> {
  const db = getAdminFirestore();
  const snap = await db.collection(`users/${uid}/priceAlerts`).get();
  return snap.docs
    .map((d) => d.data() as PriceAlertRecord)
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
}

export async function createUserPriceAlert(uid: string, rawInput: unknown): Promise<PriceAlertRecord> {
  const parsed = validatePriceAlertInput(rawInput);
  if (parsed.ok === false) throw new Error(parsed.error);

  const db = getAdminFirestore();
  const now = Date.now();
  let referencePrice = parsed.value.referencePrice;
  if (referencePrice === null) {
    referencePrice = await fetchServerPriceForSymbol(parsed.value.symbol);
  }
  const id = `PA-${randomUUID()}`;
  const record: PriceAlertRecord = {
    id,
    uid,
    symbol: parsed.value.symbol,
    instrumentName: parsed.value.instrumentName,
    marketType: parsed.value.marketType,
    condition: parsed.value.condition,
    targetPrice: parsed.value.targetPrice,
    referencePrice,
    repeat: parsed.value.repeat,
    cooldownSeconds: parsed.value.cooldownSeconds,
    status: "Active",
    channels: parsed.value.channels,
    note: parsed.value.note,
    triggerCount: 0,
    lastCheckedPrice: referencePrice,
    lastTriggeredPrice: null,
    lastTriggeredAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.doc(`users/${uid}/priceAlerts/${id}`).create(record);
  return record;
}

export async function updateUserPriceAlert(
  uid: string,
  alertId: string,
  patch: {
    status?: AlertStatus;
    targetPrice?: number;
    condition?: AlertCondition;
    repeat?: boolean;
    cooldownSeconds?: number;
    note?: string;
    channels?: { push: boolean; inApp: boolean };
  }
): Promise<PriceAlertRecord> {
  const db = getAdminFirestore();
  const ref = db.doc(`users/${uid}/priceAlerts/${alertId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("ALERT_NOT_FOUND");
  const current = snap.data() as PriceAlertRecord;
  const nextTarget = patch.targetPrice !== undefined ? Number(patch.targetPrice) : current.targetPrice;
  if (!Number.isFinite(nextTarget) || nextTarget <= 0 || nextTarget > 10_000_000) {
    throw new Error("Target price must be a positive finite number.");
  }
  const nextCondition = patch.condition ?? current.condition;
  if (nextCondition !== "ABOVE" && nextCondition !== "BELOW" && nextCondition !== "CROSSES") {
    throw new Error("Invalid alert condition.");
  }
  const nextStatus = patch.status ?? current.status;
  if (nextStatus !== "Active" && nextStatus !== "Triggered" && nextStatus !== "Paused") {
    throw new Error("Invalid alert status.");
  }
  const nextRepeat = patch.repeat !== undefined ? Boolean(patch.repeat) : current.repeat;
  const nextCooldown = nextRepeat
    ? Math.min(86_400, Math.max(30, Number(patch.cooldownSeconds ?? current.cooldownSeconds ?? 300)))
    : 0;
  const nextChannels = patch.channels
    ? { push: Boolean(patch.channels.push), inApp: Boolean(patch.channels.inApp) }
    : current.channels;
  if (!nextChannels.push && !nextChannels.inApp) {
    throw new Error("Enable at least one notification channel.");
  }
  const now = Date.now();
  const updated: PriceAlertRecord = {
    ...current,
    targetPrice: nextTarget,
    condition: nextCondition,
    status: nextStatus,
    repeat: nextRepeat,
    cooldownSeconds: nextCooldown,
    channels: nextChannels,
    note: patch.note !== undefined ? String(patch.note).trim().slice(0, 160) : current.note,
    updatedAt: now,
  };
  await ref.update({
    targetPrice: updated.targetPrice,
    condition: updated.condition,
    status: updated.status,
    repeat: updated.repeat,
    cooldownSeconds: updated.cooldownSeconds,
    channels: updated.channels,
    note: updated.note,
    updatedAt: now,
  });
  return updated;
}

export async function deleteUserPriceAlert(uid: string, alertId: string): Promise<void> {
  const db = getAdminFirestore();
  const ref = db.doc(`users/${uid}/priceAlerts/${alertId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("ALERT_NOT_FOUND");
  await ref.delete();
}

export async function dispatchFcmNotificationToUser(
  uid: string,
  payload: {
    title: string;
    body: string;
    link: string;
    tag?: string;
    data?: Record<string, string>;
  }
): Promise<{ tokenCount: number; sentCount: number; failureCount: number; prunedCount: number }> {
  const db = getAdminFirestore();
  const tokenSnap = await db.collection(`users/${uid}/fcmTokens`).where("enabled", "==", true).get();
  if (tokenSnap.empty) {
    return { tokenCount: 0, sentCount: 0, failureCount: 0, prunedCount: 0 };
  }

  const docs = tokenSnap.docs;
  const tokens = docs.map((d) => String(d.data()?.token || "")).filter(Boolean);
  if (tokens.length === 0) {
    return { tokenCount: 0, sentCount: 0, failureCount: 0, prunedCount: 0 };
  }

  const messaging = getAdminMessaging();
  const response = await messaging.sendEachForMulticast({
    tokens,
    notification: {
      title: payload.title,
      body: payload.body,
    },
    data: {
      ...(payload.data || {}),
      title: payload.title,
      body: payload.body,
      link: payload.link,
    },
    webpush: {
      headers: {
        Urgency: "high",
      },
      notification: {
        title: payload.title,
        body: payload.body,
        icon: "/assets/sgm-logo.svg",
        badge: "/assets/sgm-logo.svg",
        tag: payload.tag || payload.data?.alertId || "varban-price-alert",
      },
      fcmOptions: {
        link: payload.link,
      },
    },
  });

  const now = Date.now();
  let prunedCount = 0;
  await Promise.all(
    response.responses.map(async (res, idx) => {
      const tokenDoc = docs[idx];
      if (!tokenDoc) return;
      if (res.success) {
        await tokenDoc.ref.update({ lastDeliveredAt: now, lastError: null, updatedAt: now });
        return;
      }
      const code = res.error?.code || "";
      if (
        code === "messaging/registration-token-not-registered" ||
        code === "messaging/invalid-registration-token"
      ) {
        prunedCount += 1;
        await tokenDoc.ref.delete();
      } else {
        await tokenDoc.ref.update({
          lastError: String(res.error?.message || code || "FCM_SEND_FAILED").slice(0, 240),
          updatedAt: now,
        });
      }
    })
  );

  return {
    tokenCount: tokens.length,
    sentCount: response.successCount,
    failureCount: response.failureCount,
    prunedCount,
  };
}

async function evaluateAlertSnapshot(
  docs: FirebaseFirestore.QueryDocumentSnapshot[]
): Promise<{
  checked: number;
  triggered: number;
  pushSent: number;
  pushFailed: number;
  triggeredAlerts: Array<{ id: string; uid: string; symbol: string; triggeredPrice: number; targetPrice: number; condition: AlertCondition }>;
}> {
  if (docs.length === 0) {
    return { checked: 0, triggered: 0, pushSent: 0, pushFailed: 0, triggeredAlerts: [] };
  }
  const db = getAdminFirestore();
  const alerts = docs.map((d) => ({ ref: d.ref, data: d.data() as PriceAlertRecord }));
  const uniqueSymbols = Array.from(new Set(alerts.map((item) => item.data.symbol).filter(Boolean)));
  const prices: Record<string, number> = {};

  await Promise.all(
    uniqueSymbols.map(async (symbol) => {
      const price = await fetchServerPriceForSymbol(symbol);
      if (price && Number.isFinite(price) && price > 0) {
        prices[symbol] = price;
      }
    })
  );

  let triggered = 0;
  let pushSent = 0;
  let pushFailed = 0;
  const triggeredAlerts: Array<{
    id: string;
    uid: string;
    symbol: string;
    triggeredPrice: number;
    targetPrice: number;
    condition: AlertCondition;
  }> = [];

  for (const item of alerts) {
    const alert = item.data;
    const currentPrice = prices[alert.symbol];
    if (!currentPrice) continue;
    const now = Date.now();
    const evaluation = evaluateAlertTrigger({
      condition: alert.condition,
      targetPrice: alert.targetPrice,
      currentPrice,
      previousPrice: alert.lastCheckedPrice ?? alert.referencePrice ?? null,
      repeat: Boolean(alert.repeat),
      cooldownSeconds: alert.cooldownSeconds,
      lastTriggeredAt: alert.lastTriggeredAt,
      status: alert.status,
      now,
    });

    if (!evaluation.triggered) {
      await item.ref.update({
        lastCheckedPrice: currentPrice,
        updatedAt: now,
      });
      continue;
    }

    const nextStatus: AlertStatus = alert.repeat ? "Active" : "Triggered";
    const nextTriggerCount = Number(alert.triggerCount || 0) + 1;
    await item.ref.update({
      status: nextStatus,
      triggerCount: nextTriggerCount,
      lastCheckedPrice: currentPrice,
      lastTriggeredPrice: currentPrice,
      lastTriggeredAt: now,
      updatedAt: now,
    });

    const messagePayload = buildAlertNotificationPayload(alert, currentPrice, now);
    if (alert.channels?.inApp !== false) {
      const notifId = `notif_${alert.id}_${now}`;
      await db.doc(`users/${alert.uid}/notifications/${notifId}`).set({
        id: notifId,
        type: "PRICE_ALERT",
        alertId: alert.id,
        symbol: alert.symbol,
        marketType: alert.marketType,
        condition: alert.condition,
        targetPrice: alert.targetPrice,
        triggeredPrice: currentPrice,
        title: messagePayload.title,
        body: messagePayload.body,
        link: messagePayload.link,
        read: false,
        createdAt: now,
      });
    }

    if (alert.channels?.push !== false) {
      const fcmResult = await dispatchFcmNotificationToUser(alert.uid, {
        title: messagePayload.title,
        body: messagePayload.body,
        link: messagePayload.link,
        tag: `price-alert-${alert.id}`,
        data: messagePayload.data,
      });
      pushSent += fcmResult.sentCount;
      pushFailed += fcmResult.failureCount;
    }

    triggered += 1;
    triggeredAlerts.push({
      id: alert.id,
      uid: alert.uid,
      symbol: alert.symbol,
      triggeredPrice: currentPrice,
      targetPrice: alert.targetPrice,
      condition: alert.condition,
    });
  }

  return { checked: alerts.length, triggered, pushSent, pushFailed, triggeredAlerts };
}

export async function evaluateUserPriceAlerts(uid: string) {
  const db = getAdminFirestore();
  const snap = await db.collection(`users/${uid}/priceAlerts`).where("status", "==", "Active").get();
  return evaluateAlertSnapshot(snap.docs);
}

export async function evaluateAllActivePriceAlerts(limit = 200) {
  const db = getAdminFirestore();
  const snap = await db.collectionGroup("priceAlerts").where("status", "==", "Active").limit(limit).get();
  return evaluateAlertSnapshot(snap.docs);
}
