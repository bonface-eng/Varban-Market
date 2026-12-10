'use client';

type AuthenticatedAppUser = { uid: string; getIdToken: (forceRefresh?: boolean) => Promise<string> };
import {
  collection,
  deleteDoc,
  doc,
  setDoc,
  updateDoc,
  type Firestore,
} from "firebase/firestore";
import { initializeFirebase } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import {
  validatePriceAlertInput,
  type AlertCondition,
  type AlertStatus,
  type CreatePriceAlertInput,
  type PriceAlertRecord,
} from "@/app/lib/price-alerts-core";

export type PushSupportStatus =
  | "ready"
  | "permission-prompt"
  | "permission-denied"
  | "vapid-missing"
  | "unsupported";

export interface FcmRegistrationResult {
  ok: boolean;
  mode: "fcm" | "browser-sw" | "unavailable";
  permission: NotificationPermission | "unsupported";
  vapidConfigured: boolean;
  swRegistered: boolean;
  token: string | null;
  deviceId: string | null;
  persistedMode: "server" | "firestore" | "none";
  message: string;
}

export function getPublicVapidKey(): string {
  return String(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || "").trim();
}

export function getBrowserDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Web Browser";
  const ua = navigator.userAgent || "";
  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os = "Desktop";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Linux/i.test(ua)) os = "Linux";

  return `${browser} on ${os}`;
}

async function hashTokenClient(token: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(token);
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `fcm_${hex.slice(0, 32)}`;
  }
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fcm_${Math.abs(h).toString(16).padStart(8, "0")}_${token.length}`;
}

export async function getFcmClientSupport(): Promise<{
  browserSupported: boolean;
  fcmSupported: boolean;
  permission: NotificationPermission | "unsupported";
  vapidConfigured: boolean;
  status: PushSupportStatus;
}> {
  if (typeof window === "undefined") {
    return {
      browserSupported: false,
      fcmSupported: false,
      permission: "unsupported",
      vapidConfigured: Boolean(getPublicVapidKey()),
      status: "unsupported",
    };
  }

  const browserSupported =
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;
  const permission: NotificationPermission | "unsupported" =
    "Notification" in window ? Notification.permission : "unsupported";
  const vapidConfigured = Boolean(getPublicVapidKey());

  let fcmSupported = false;
  if (browserSupported) {
    try {
      const { isSupported } = await import("firebase/messaging");
      fcmSupported = await isSupported();
    } catch {
      fcmSupported = false;
    }
  }

  let status: PushSupportStatus = "ready";
  if (!browserSupported) status = "unsupported";
  else if (permission === "denied") status = "permission-denied";
  else if (permission !== "granted") status = "permission-prompt";
  else if (!vapidConfigured) status = "vapid-missing";
  else if (!fcmSupported) status = "unsupported";

  return { browserSupported, fcmSupported, permission, vapidConfigured, status };
}

export async function ensureFcmServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js", {
      scope: "/",
    });
    await navigator.serviceWorker.ready;
    return registration;
  } catch (error) {
    console.warn("[FCM] Service worker registration failed:", error);
    return null;
  }
}

export async function registerFcmPushNotifications(
  user: AuthenticatedAppUser | null | undefined,
  db: Firestore | null | undefined
): Promise<FcmRegistrationResult> {
  if (!user) {
    return {
      ok: false,
      mode: "unavailable",
      permission: "Notification" in window ? Notification.permission : "unsupported",
      vapidConfigured: Boolean(getPublicVapidKey()),
      swRegistered: false,
      token: null,
      deviceId: null,
      persistedMode: "none",
      message: "Sign in to register push notifications.",
    };
  }

  if (typeof window === "undefined" || !("Notification" in window)) {
    return {
      ok: false,
      mode: "unavailable",
      permission: "unsupported",
      vapidConfigured: Boolean(getPublicVapidKey()),
      swRegistered: false,
      token: null,
      deviceId: null,
      persistedMode: "none",
      message: "This browser does not support Web Notifications.",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      mode: "unavailable",
      permission,
      vapidConfigured: Boolean(getPublicVapidKey()),
      swRegistered: false,
      token: null,
      deviceId: null,
      persistedMode: "none",
      message:
        permission === "denied"
          ? "Notifications are blocked in your browser site settings."
          : "Notification permission prompt was dismissed.",
    };
  }

  const swReg = await ensureFcmServiceWorker();
  const vapidKey = getPublicVapidKey();
  if (!vapidKey) {
    return {
      ok: true,
      mode: "browser-sw",
      permission,
      vapidConfigured: false,
      swRegistered: Boolean(swReg),
      token: null,
      deviceId: null,
      persistedMode: "none",
      message:
        "Browser notifications and Service Worker are active. Set NEXT_PUBLIC_FIREBASE_VAPID_KEY to issue FCM device push tokens.",
    };
  }

  try {
    const { isSupported, getMessaging, getToken } = await import("firebase/messaging");
    const supported = await isSupported();
    if (!supported) {
      return {
        ok: true,
        mode: "browser-sw",
        permission,
        vapidConfigured: true,
        swRegistered: Boolean(swReg),
        token: null,
        deviceId: null,
        persistedMode: "none",
        message: "Browser notification alerts enabled; background FCM PushManager is unavailable in this context.",
      };
    }

    const { app } = initializeFirebase();
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swReg || undefined,
    });

    if (!token) {
      return {
        ok: false,
        mode: "browser-sw",
        permission,
        vapidConfigured: true,
        swRegistered: Boolean(swReg),
        token: null,
        deviceId: null,
        persistedMode: "none",
        message: "Firebase Cloud Messaging did not return a registration token.",
      };
    }

    const deviceLabel = getBrowserDeviceLabel();
    const deviceId = await hashTokenClient(token);
    let persistedMode: "server" | "firestore" | "none" = "none";

    try {
      const response = await authFetch(user, "/api/notifications/fcm/register", {
        method: "POST",
        body: JSON.stringify({ token, deviceLabel }),
      });
      if (response.ok) {
        persistedMode = "server";
      } else if (response.status === 503 && db) {
        const now = Date.now();
        await setDoc(
          doc(db, `users/${user.uid}/fcmTokens`, deviceId),
          {
            id: deviceId,
            uid: user.uid,
            token,
            platform: "web",
            deviceLabel,
            userAgent: (navigator.userAgent || "unknown").slice(0, 240),
            enabled: true,
            lastDeliveredAt: null,
            lastError: null,
            createdAt: now,
            updatedAt: now,
          },
          { merge: true }
        );
        persistedMode = "firestore";
      }
    } catch {
      if (db) {
        const now = Date.now();
        await setDoc(
          doc(db, `users/${user.uid}/fcmTokens`, deviceId),
          {
            id: deviceId,
            uid: user.uid,
            token,
            platform: "web",
            deviceLabel,
            userAgent: (navigator.userAgent || "unknown").slice(0, 240),
            enabled: true,
            lastDeliveredAt: null,
            lastError: null,
            createdAt: now,
            updatedAt: now,
          },
          { merge: true }
        );
        persistedMode = "firestore";
      }
    }

    return {
      ok: true,
      mode: "fcm",
      permission,
      vapidConfigured: true,
      swRegistered: Boolean(swReg),
      token,
      deviceId,
      persistedMode,
      message: "Firebase Cloud Messaging push notifications are active on this device.",
    };
  } catch (error) {
    return {
      ok: false,
      mode: "browser-sw",
      permission,
      vapidConfigured: true,
      swRegistered: Boolean(swReg),
      token: null,
      deviceId: null,
      persistedMode: "none",
      message: error instanceof Error ? error.message : "Could not initialize Firebase Cloud Messaging.",
    };
  }
}

export async function unregisterFcmPushDevice(
  user: AuthenticatedAppUser,
  db: Firestore | null | undefined,
  deviceId: string
): Promise<void> {
  const response = await authFetch(
    user,
    `/api/notifications/fcm/register?deviceId=${encodeURIComponent(deviceId)}`,
    { method: "DELETE" }
  ).catch(() => null);

  if (response?.ok) return;
  if (db) {
    await deleteDoc(doc(db, `users/${user.uid}/fcmTokens`, deviceId));
  }
}

export async function subscribeForegroundFcmMessages(
  handler: (payload: {
    title: string;
    body: string;
    link: string;
    symbol?: string;
    alertId?: string;
  }) => void
): Promise<() => void> {
  if (typeof window === "undefined") return () => {};
  try {
    const { isSupported, getMessaging, onMessage } = await import("firebase/messaging");
    if (!(await isSupported())) return () => {};
    const { app } = initializeFirebase();
    const messaging = getMessaging(app);
    return onMessage(messaging, (payload) => {
      const data = payload.data || {};
      const title = payload.notification?.title || data.title || "Varban Price Alert";
      const body = payload.notification?.body || data.body || "A tracked instrument crossed your target.";
      const link = typeof data.link === "string" && data.link.startsWith("/") ? data.link : "/client/alerts";
      handler({
        title,
        body,
        link,
        symbol: data.symbol,
        alertId: data.alertId,
      });
    });
  } catch {
    return () => {};
  }
}

export async function showNativeNotification(params: {
  title: string;
  body: string;
  link?: string;
  tag?: string;
}): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") {
    return false;
  }
  const safeLink = params.link && params.link.startsWith("/") ? params.link : "/client/alerts";
  try {
    if ("serviceWorker" in navigator) {
      const reg = await ensureFcmServiceWorker();
      if (reg?.showNotification) {
        await reg.showNotification(params.title, {
          body: params.body,
          icon: "/assets/sgm-logo.svg",
          badge: "/assets/sgm-logo.svg",
          tag: params.tag || "varban-price-alert",
          data: { link: safeLink },
        });
        return true;
      }
    }
    new Notification(params.title, {
      body: params.body,
      icon: "/assets/sgm-logo.svg",
      tag: params.tag || "varban-price-alert",
    });
    return true;
  } catch {
    return false;
  }
}

export async function createPriceAlertClient(
  user: AuthenticatedAppUser,
  db: Firestore | null | undefined,
  input: CreatePriceAlertInput
): Promise<PriceAlertRecord> {
  const validated = validatePriceAlertInput(input);
  if (validated.ok === false) throw new Error(validated.error);

  const response = await authFetch(user, "/api/alerts", {
    method: "POST",
    body: JSON.stringify(input),
  }).catch(() => null);

  if (response?.ok) {
    const json = await response.json();
    return json.alert as PriceAlertRecord;
  }
  if (response && response.status !== 503) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error || "Could not create price alert.");
  }

  if (!db) throw new Error("Database connection unavailable.");
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `PA-${crypto.randomUUID()}`
      : `PA-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const now = Date.now();
  const record: PriceAlertRecord = {
    id,
    uid: user.uid,
    symbol: validated.value.symbol,
    instrumentName: validated.value.instrumentName,
    marketType: validated.value.marketType,
    condition: validated.value.condition,
    targetPrice: validated.value.targetPrice,
    referencePrice: validated.value.referencePrice,
    repeat: validated.value.repeat,
    cooldownSeconds: validated.value.cooldownSeconds,
    status: "Active",
    channels: validated.value.channels,
    note: validated.value.note,
    triggerCount: 0,
    lastCheckedPrice: validated.value.referencePrice,
    lastTriggeredPrice: null,
    lastTriggeredAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(collection(db, `users/${user.uid}/priceAlerts`), id), record);
  return record;
}

export async function updatePriceAlertClient(
  user: AuthenticatedAppUser,
  db: Firestore | null | undefined,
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
): Promise<void> {
  const response = await authFetch(user, `/api/alerts/${encodeURIComponent(alertId)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  }).catch(() => null);

  if (response?.ok) return;
  if (response && response.status !== 503) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error || "Could not update price alert.");
  }
  if (!db) throw new Error("Database connection unavailable.");
  await updateDoc(doc(db, `users/${user.uid}/priceAlerts`, alertId), {
    ...patch,
    updatedAt: Date.now(),
  });
}

export async function deletePriceAlertClient(
  user: AuthenticatedAppUser,
  db: Firestore | null | undefined,
  alertId: string
): Promise<void> {
  const response = await authFetch(user, `/api/alerts/${encodeURIComponent(alertId)}`, {
    method: "DELETE",
  }).catch(() => null);

  if (response?.ok) return;
  if (response && response.status !== 503) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error || "Could not delete price alert.");
  }
  if (!db) throw new Error("Database connection unavailable.");
  await deleteDoc(doc(db, `users/${user.uid}/priceAlerts`, alertId));
}
