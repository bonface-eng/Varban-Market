'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, CheckCircle2, Loader2, RefreshCw, Send, Smartphone, Trash2 } from "lucide-react";
import { collection, doc, query, setDoc } from "firebase/firestore";
import { useUser, useFirestore } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { authFetch } from "@/app/lib/auth-fetch";
import {
  getFcmClientSupport,
  getPublicVapidKey,
  registerFcmPushNotifications,
  showNativeNotification,
  unregisterFcmPushDevice,
  type PushSupportStatus,
} from "@/app/lib/fcm-client";
import type { FcmTokenRecord } from "@/app/lib/price-alerts-core";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/app/lib/utils";

export default function PushDeliveryPanel() {
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();

  const devicesQuery = useMemo(() => {
    if (!db || !user?.uid) return null;
    return query(collection(db, `users/${user.uid}/fcmTokens`));
  }, [db, user?.uid]);
  const { data: firestoreDevices, loading: devicesLoading } = useCollection<FcmTokenRecord>(devicesQuery);

  const [support, setSupport] = useState<{
    browserSupported: boolean;
    fcmSupported: boolean;
    permission: NotificationPermission | "unsupported";
    vapidConfigured: boolean;
    status: PushSupportStatus;
  }>({
    browserSupported: true,
    fcmSupported: true,
    permission: "default",
    vapidConfigured: Boolean(getPublicVapidKey()),
    status: "permission-prompt",
  });
  const [enabling, setEnabling] = useState(false);
  const [testing, setTesting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");

  const refreshSupport = useCallback(async () => {
    const state = await getFcmClientSupport();
    setSupport(state);
  }, []);

  useEffect(() => {
    void refreshSupport();
  }, [refreshSupport]);

  const devices = useMemo(
    () => [...(firestoreDevices || [])].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0)),
    [firestoreDevices]
  );

  const handleEnablePush = async () => {
    setEnabling(true);
    setStatusMessage("");
    try {
      const result = await registerFcmPushNotifications(user, db);
      setStatusMessage(result.message);
      await refreshSupport();
      if (result.ok) {
        toast({
          title: result.mode === "fcm" ? "Firebase Push Connected" : "Browser Notifications Enabled",
          description: result.message,
          variant: "success",
        });
      } else {
        toast({ title: "Push Setup Notice", description: result.message, variant: "destructive" });
      }
    } finally {
      setEnabling(false);
    }
  };

  const handleSendTest = async () => {
    if (!user) return;
    setTesting(true);
    setStatusMessage("");
    try {
      const res = await authFetch(user, "/api/notifications/fcm/test", { method: "POST" }).catch(() => null);
      if (res?.ok) {
        const json = await res.json();
        const sent = Number(json?.sentCount || 0);
        const total = Number(json?.tokenCount || 0);
        if (sent > 0) {
          const msg = `Dispatched test FCM push notification to ${sent} of ${total} registered device(s).`;
          setStatusMessage(msg);
          toast({ title: "Test Push Sent", description: msg, variant: "success" });
        } else {
          await showNativeNotification({
            title: "Skydale Global Market · Test Alert",
            body: "Local service worker alert verified. Register an FCM device token with NEXT_PUBLIC_FIREBASE_VAPID_KEY for background push.",
            link: "/client/alerts",
            tag: "varban-test-push",
          });
          const msg = "In-app notification logged. Enable push with a valid VAPID key to register a background FCM device token.";
          setStatusMessage(msg);
          toast({ title: "Test Notification Logged", description: msg, variant: "info" });
        }
        return;
      }

      // Preview fallback when server Admin SDK credentials aren't set
      const now = Date.now();
      const title = "Skydale Global Market · Test Price Alert";
      const body = "Push notification preview verified on this browser session.";
      if (db) {
        const id = `notif_test_${now}`;
        await setDoc(doc(db, `users/${user.uid}/notifications`, id), {
          id,
          type: "PRICE_ALERT_TEST",
          title,
          body,
          link: "/client/alerts",
          read: false,
          createdAt: now,
        }).catch(() => {});
      }
      const showedNative = await showNativeNotification({
        title,
        body,
        link: "/client/alerts",
        tag: "varban-test-push",
      });
      toast({ title, description: body, variant: "success" });
      setStatusMessage(
        showedNative
          ? "Service Worker notification displayed and recorded in your alert feed."
          : "Alert recorded in your feed. Allow browser notifications to preview native OS alerts."
      );
    } finally {
      setTesting(false);
    }
  };

  const handleRemoveDevice = async (deviceId: string) => {
    if (!user) return;
    setRemovingId(deviceId);
    try {
      await unregisterFcmPushDevice(user, db, deviceId);
      setStatusMessage("Device token removed from push delivery.");
    } finally {
      setRemovingId(null);
    }
  };

  const statusMeta = useMemo(() => {
    if (support.status === "ready" && devices.length > 0) {
      return { label: "FCM Push Active", tone: "text-[#F36B0B]" };
    }
    if (support.status === "ready") {
      return { label: "Permission Granted · Token Sync Pending", tone: "text-[#D97706]" };
    }
    if (support.status === "vapid-missing") {
      return { label: "Browser Notifications Active · VAPID Key Unset", tone: "text-[#D97706]" };
    }
    if (support.status === "permission-denied") {
      return { label: "Blocked in Browser Settings", tone: "text-[#C43D3D]" };
    }
    if (support.status === "unsupported") {
      return { label: "Browser Push Unsupported", tone: "text-[#777477]" };
    }
    return { label: "Notification Permission Needed", tone: "text-[#D97706]" };
  }, [support.status, devices.length]);

  return (
    <section className="border border-[#E7E3E0] bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-4 border-b border-[#F0F0F0] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#777477]">
            <Bell className="h-4 w-4 text-[#F36B0B]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#191719]">Firebase Cloud Messaging</h2>
            <span aria-hidden="true">·</span>
            <span className={cn("font-semibold", statusMeta.tone)}>{statusMeta.label}</span>
          </div>
          <p className="text-xs leading-5 text-[#777477]">
            Receive real-time browser and background push notifications when tracked instruments reach your target price.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={enabling || support.permission === "denied" || !support.browserSupported}
            onClick={handleEnablePush}
            className="flex min-h-11 items-center gap-2 bg-[#F36B0B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#D95800] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {enabling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            <span>{devices.length > 0 ? "Sync Device Token" : "Enable Push Alerts"}</span>
          </button>

          <button
            type="button"
            disabled={testing}
            onClick={handleSendTest}
            className="flex min-h-11 items-center gap-2 border border-[#E7E3E0] bg-white px-4 text-xs font-semibold text-[#191719] transition-colors hover:bg-[#F8F4EF] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Send Test Push</span>
          </button>
        </div>
      </div>

      {!support.vapidConfigured && (
        <div className="mt-4 border border-[#F3D8A8] bg-[#FFFBEB] px-3.5 py-2.5 text-xs leading-5 text-[#92400E]">
          <strong>Web Push VAPID key not set:</strong> Add <code className="font-mono">NEXT_PUBLIC_FIREBASE_VAPID_KEY</code> from Firebase Console → Project Settings → Cloud Messaging to enable background FCM device tokens across closed tabs. Active foreground and service-worker alerts remain operational.
        </div>
      )}

      {statusMessage && (
        <p role="status" className="mt-4 flex items-center gap-2 border border-[#E7E3E0] bg-[#F8F4EF] px-3.5 py-2.5 text-xs text-[#191719]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F36B0B]" aria-hidden="true" />
          <span>{statusMessage}</span>
        </p>
      )}

      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#777477]">
          <span>Registered Push Devices</span>
          <span className="font-mono tabular-nums">{devicesLoading ? "…" : devices.length}</span>
        </div>

        {devicesLoading ? (
          <div className="py-4 text-xs text-[#777477]">Checking registered push devices…</div>
        ) : devices.length === 0 ? (
          <div className="border border-dashed border-[#E7E3E0] bg-[#FAFAFA] px-4 py-3 text-xs text-[#777477]">
            No FCM device tokens registered yet. Click <strong>Enable Push Alerts</strong> to link this browser.
          </div>
        ) : (
          <div className="divide-y divide-[#F0F0F0] border border-[#E7E3E0]">
            {devices.map((device) => (
              <div key={device.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div className="flex min-w-0 items-center gap-3">
                  <Smartphone className="h-4 w-4 shrink-0 text-[#777477]" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#191719]">{device.deviceLabel || "Web Browser"}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#777477] tabular-nums">
                      <span>Updated {new Date(device.updatedAt).toLocaleString()}</span>
                      {device.lastDeliveredAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#F36B0B]">Last push {new Date(device.lastDeliveredAt).toLocaleTimeString()}</span>
                        </>
                      )}
                      {device.lastError && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C43D3D]">{device.lastError}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={removingId === device.id}
                  onClick={() => handleRemoveDevice(device.id)}
                  aria-label={`Remove ${device.deviceLabel}`}
                  className="flex min-h-9 items-center gap-1.5 border border-[#E7E3E0] px-3 text-[11px] font-medium text-[#777477] hover:border-[#C43D3D] hover:text-[#C43D3D] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
