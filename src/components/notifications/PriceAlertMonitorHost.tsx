'use client';

import { useEffect, useMemo, useRef } from "react";
import { collection, doc, query, setDoc, updateDoc, where } from "firebase/firestore";
import { useUser, useFirestore } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { useToast } from "@/components/ui/toast";
import { authFetch } from "@/app/lib/auth-fetch";
import { fetchLivePrice, isFreshQuote } from "@/app/lib/market-service";
import {
  buildAlertNotificationPayload,
  evaluateAlertTrigger,
  type AlertStatus,
  type PriceAlertRecord,
} from "@/app/lib/price-alerts-core";
import {
  ensureFcmServiceWorker,
  showNativeNotification,
  subscribeForegroundFcmMessages,
} from "@/app/lib/fcm-client";

async function fetchClientPriceForAlert(alert: PriceAlertRecord): Promise<number | null> {
  if (alert.marketType === "DERIVED") {
    try {
      const res = await fetch(
        `/api/synthetic/ticks?symbol=${encodeURIComponent(alert.symbol)}&count=1`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const tick = Array.isArray(json?.ticks) ? json.ticks[json.ticks.length - 1] : json?.lastTick;
        const price = Number(tick?.price);
        if (Number.isFinite(price) && price > 0) return price;
      }
    } catch {
      // Fall back to standard market-data route
    }
  }
  const quote = await fetchLivePrice(alert.symbol);
  if (isFreshQuote(quote, 120_000) || (Number.isFinite(quote.price) && quote.price > 0)) {
    return quote.price;
  }
  return null;
}

export default function PriceAlertMonitorHost() {
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  const inFlight = useRef(false);
  const alertsRef = useRef<PriceAlertRecord[]>([]);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const activeAlertsQuery = useMemo(() => {
    if (!db || !user?.uid) return null;
    return query(
      collection(db, `users/${user.uid}/priceAlerts`),
      where("status", "==", "Active")
    );
  }, [db, user?.uid]);

  const { data: activeAlertsData } = useCollection<PriceAlertRecord>(activeAlertsQuery);
  const activeAlerts = useMemo(() => activeAlertsData || [], [activeAlertsData]);
  alertsRef.current = activeAlerts;

  // Register SW if permission already granted & subscribe to foreground FCM push payloads
  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    let unsubscribe = () => {};

    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      void ensureFcmServiceWorker();
    }

    void subscribeForegroundFcmMessages((payload) => {
      if (!active) return;
      toastRef.current({
        title: payload.title,
        description: payload.body,
        variant: "info",
      });
    }).then((unsub) => {
      if (active) unsubscribe = unsub;
      else unsub();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.uid]);

  // Evaluate active alerts periodically via server (for multi-device FCM) with client fallback
  useEffect(() => {
    if (!user?.uid || !db || activeAlerts.length === 0) return;
    let stopped = false;

    const evaluate = async () => {
      if (stopped || inFlight.current) return;
      const currentAlerts = alertsRef.current;
      if (currentAlerts.length === 0) return;

      inFlight.current = true;
      try {
        const res = await authFetch(user, "/api/alerts/evaluate", { method: "POST" }).catch(() => null);
        if (res?.ok) {
          const summary = await res.json().catch(() => null);
          const triggered = Array.isArray(summary?.triggeredAlerts) ? summary.triggeredAlerts : [];
          for (const hit of triggered) {
            const matched = currentAlerts.find((item) => item.id === hit.id);
            if (!matched) continue;
            const msg = buildAlertNotificationPayload(matched, Number(hit.triggeredPrice));
            toastRef.current({
              title: msg.title,
              description: msg.body,
              variant: "info",
            });
            // If FCM push didn't deliver (e.g. no VAPID token stored yet), fire browser SW notification locally
            if ((summary?.pushSent ?? 0) === 0 && matched.channels?.push !== false) {
              void showNativeNotification({
                title: msg.title,
                body: msg.body,
                link: msg.link,
                tag: `price-alert-${matched.id}`,
              });
            }
          }
          return;
        }

        // Client fallback when server Admin SDK credentials aren't configured in preview
        if (!res || res.status === 503) {
          const bySymbol = new Map<string, PriceAlertRecord>();
          for (const item of currentAlerts) {
            if (!bySymbol.has(item.symbol)) bySymbol.set(item.symbol, item);
          }
          const prices: Record<string, number> = {};
          await Promise.all(
            Array.from(bySymbol.entries()).map(async ([symbol, sample]) => {
              const price = await fetchClientPriceForAlert(sample);
              if (price && Number.isFinite(price) && price > 0) prices[symbol] = price;
            })
          );
          if (stopped) return;

          for (const alert of currentAlerts) {
            const currentPrice = prices[alert.symbol];
            if (!currentPrice) continue;
            const now = Date.now();
            const result = evaluateAlertTrigger({
              condition: alert.condition,
              targetPrice: alert.targetPrice,
              currentPrice,
              previousPrice: alert.lastCheckedPrice ?? alert.referencePrice ?? null,
              repeat: alert.repeat,
              cooldownSeconds: alert.cooldownSeconds,
              lastTriggeredAt: alert.lastTriggeredAt,
              status: alert.status,
              now,
            });
            const alertRef = doc(db, `users/${user.uid}/priceAlerts`, alert.id);
            if (!result.triggered) {
              await updateDoc(alertRef, {
                lastCheckedPrice: currentPrice,
                updatedAt: now,
              }).catch(() => {});
              continue;
            }

            const nextStatus: AlertStatus = alert.repeat ? "Active" : "Triggered";
            await updateDoc(alertRef, {
              status: nextStatus,
              triggerCount: Number(alert.triggerCount || 0) + 1,
              lastCheckedPrice: currentPrice,
              lastTriggeredPrice: currentPrice,
              lastTriggeredAt: now,
              updatedAt: now,
            });

            const msg = buildAlertNotificationPayload(alert, currentPrice, now);
            if (alert.channels?.inApp !== false) {
              const notifId = `notif_${alert.id}_${now}`;
              await setDoc(doc(db, `users/${user.uid}/notifications`, notifId), {
                id: notifId,
                type: "PRICE_ALERT",
                alertId: alert.id,
                symbol: alert.symbol,
                marketType: alert.marketType,
                condition: alert.condition,
                targetPrice: alert.targetPrice,
                triggeredPrice: currentPrice,
                title: msg.title,
                body: msg.body,
                link: msg.link,
                read: false,
                createdAt: now,
              }).catch(() => {});
            }

            toastRef.current({
              title: msg.title,
              description: msg.body,
              variant: "info",
            });

            if (alert.channels?.push !== false) {
              void showNativeNotification({
                title: msg.title,
                body: msg.body,
                link: msg.link,
                tag: `price-alert-${alert.id}`,
              });
            }
          }
        }
      } finally {
        inFlight.current = false;
      }
    };

    void evaluate();
    const interval = window.setInterval(() => {
      void evaluate();
    }, 8_000);

    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [user, db, activeAlerts.length]);

  return null;
}
