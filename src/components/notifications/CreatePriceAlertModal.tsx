'use client';

import AppSelect from '@/components/ui/app-select';

import { useEffect, useMemo, useState } from "react";
import { Bell, CheckCircle2, Loader2, X } from "lucide-react";
import { AVAILABLE_INSTRUMENTS } from "@/app/lib/instruments";
import { fetchLivePrice } from "@/app/lib/market-service";
import { useUser, useFirestore } from "@/firebase";
import {
  formatAlertPrice,
  inferAlertMarketType,
  type AlertCondition,
  type PriceAlertRecord,
} from "@/app/lib/price-alerts-core";
import {
  createPriceAlertClient,
  getFcmClientSupport,
  registerFcmPushNotifications,
} from "@/app/lib/fcm-client";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/app/lib/utils";

interface CreatePriceAlertModalProps {
  open: boolean;
  onClose: () => void;
  defaultSymbol?: string;
  defaultPrice?: number | null;
  lockSymbol?: boolean;
  onCreated?: (alert: PriceAlertRecord) => void;
}

export default function CreatePriceAlertModal({
  open,
  onClose,
  defaultSymbol,
  defaultPrice,
  lockSymbol = false,
  onCreated,
}: CreatePriceAlertModalProps) {
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();

  const [symbol, setSymbol] = useState(defaultSymbol || AVAILABLE_INSTRUMENTS[0].symbol);
  const [condition, setCondition] = useState<AlertCondition>("ABOVE");
  const [targetPriceInput, setTargetPriceInput] = useState("");
  const [livePrice, setLivePrice] = useState<number | null>(defaultPrice ?? null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(300);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [pushPermission, setPushPermission] = useState<NotificationPermission | "unsupported">("default");
  const [enablingPush, setEnablingPush] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    const nextSym = defaultSymbol || AVAILABLE_INSTRUMENTS[0].symbol;
    setSymbol(nextSym);
    setLivePrice(defaultPrice ?? null);
    if (defaultPrice && Number.isFinite(defaultPrice) && defaultPrice > 0) {
      setTargetPriceInput(String(defaultPrice));
    } else {
      setTargetPriceInput("");
    }
    void getFcmClientSupport().then((s) => setPushPermission(s.permission));
  }, [open, defaultSymbol, defaultPrice]);

  useEffect(() => {
    if (!open || !symbol) return;
    if (defaultPrice && symbol === defaultSymbol && Number.isFinite(defaultPrice) && defaultPrice > 0) {
      return;
    }
    let active = true;
    setPriceLoading(true);
    const load = async () => {
      try {
        const marketType = inferAlertMarketType(symbol);
        let fetched: number | null = null;
        if (marketType === "DERIVED") {
          const res = await fetch(`/api/synthetic/ticks?symbol=${encodeURIComponent(symbol)}&count=1`, { cache: "no-store" });
          if (res.ok) {
            const json = await res.json().catch(() => null);
            const t = Array.isArray(json?.ticks) ? json.ticks[json.ticks.length - 1] : json?.lastTick;
            if (Number(t?.price) > 0) fetched = Number(t.price);
          }
        }
        if (!fetched) {
          const quote = await fetchLivePrice(symbol);
          if (Number.isFinite(quote.price) && quote.price > 0) fetched = quote.price;
        }
        if (active && fetched) {
          setLivePrice(fetched);
          setTargetPriceInput((prev) => (prev ? prev : String(fetched)));
        }
      } finally {
        if (active) setPriceLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [open, symbol, defaultSymbol, defaultPrice]);

  const instrumentMeta = useMemo(
    () => AVAILABLE_INSTRUMENTS.find((item) => item.symbol === symbol),
    [symbol]
  );

  if (!open) return null;

  const applyPercentOffset = (pct: number) => {
    if (!livePrice || livePrice <= 0) return;
    const raw = livePrice * (1 + pct / 100);
    const decimals = livePrice < 10 ? 5 : 2;
    setTargetPriceInput(raw.toFixed(decimals));
    if (pct > 0) setCondition("ABOVE");
    else if (pct < 0) setCondition("BELOW");
  };

  const handleEnablePush = async () => {
    setEnablingPush(true);
    try {
      const result = await registerFcmPushNotifications(user, db);
      setPushPermission(result.permission);
      if (result.ok) {
        setPushEnabled(true);
        toast({ title: "Push Notifications Ready", description: result.message, variant: "success" });
      } else {
        setError(result.message);
      }
    } finally {
      setEnablingPush(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError("Please sign in to save price alerts.");
      return;
    }
    const parsedTarget = Number(targetPriceInput);
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setError("Enter a valid positive target price.");
      return;
    }
    if (!pushEnabled && !inAppEnabled) {
      setError("Select at least one notification channel.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const alert = await createPriceAlertClient(user, db, {
        symbol,
        instrumentName: instrumentMeta?.name || symbol,
        condition,
        targetPrice: parsedTarget,
        referencePrice: livePrice,
        repeat,
        cooldownSeconds: repeat ? cooldownSeconds : 0,
        channels: { push: pushEnabled, inApp: inAppEnabled },
        note,
      });
      toast({
        title: `Alert Set · ${alert.symbol}`,
        description: `Monitoring ${alert.condition.toLowerCase()} ${formatAlertPrice(alert.targetPrice, alert.symbol)}`,
        variant: "success",
      });
      onCreated?.(alert);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save price alert.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[600] flex items-center justify-center bg-[#0A0A0A]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-price-alert-title"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden border border-[#E4E4E4] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E4E4E4] bg-[#F7F7F5] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-[#0055FF]" aria-hidden="true" />
            <h2 id="create-price-alert-title" className="text-xs font-bold uppercase tracking-widest text-[#0A0A0A]">
              New Price Alert
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center text-[#6B7280] transition-colors hover:bg-[#E4E4E4] hover:text-[#0A0A0A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
                Tracked Instrument
              </label>
              <AppSelect
                value={symbol}
                disabled={lockSymbol}
                onChange={(e) => {
                  setSymbol(e.target.value);
                  setLivePrice(null);
                  setTargetPriceInput("");
                }}
                className="min-h-11 w-full border border-[#D1D5DB] bg-white px-3 text-sm font-medium text-[#0A0A0A] focus:border-[#0055FF] focus:outline-none disabled:bg-[#F7F7F5]"
              >
                {AVAILABLE_INSTRUMENTS.map((inst) => (
                  <option key={inst.symbol} value={inst.symbol}>
                    {inst.symbol} — {inst.name}
                  </option>
                ))}
              </AppSelect>
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
                Current Market Price
              </span>
              <div className="flex min-h-11 items-center justify-between border border-[#E4E4E4] bg-[#F7F7F5] px-3">
                <span className="font-mono text-sm font-bold tabular-nums text-[#0A0A0A]">
                  {priceLoading ? "Fetching…" : livePrice ? formatAlertPrice(livePrice, symbol) : "Unavailable"}
                </span>
                <span className="text-[11px] font-medium text-[#6B7280]">
                  {inferAlertMarketType(symbol) === "DERIVED" ? "Derived" : "Spot"}
                </span>
              </div>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
              Trigger Condition
            </span>
            <div className="grid grid-cols-3 gap-1.5 bg-[#F3F4F6] p-1">
              {(
                [
                  { id: "ABOVE", label: "Rises Above" },
                  { id: "BELOW", label: "Drops Below" },
                  { id: "CROSSES", label: "Crosses" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCondition(opt.id)}
                  className={cn(
                    "min-h-10 px-2 text-xs font-semibold transition-colors whitespace-nowrap",
                    condition === opt.id
                      ? "bg-white text-[#0A0A0A] shadow-sm border border-[#E4E4E4]"
                      : "text-[#6B7280] hover:text-[#0A0A0A]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="target-price-input" className="text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
                Target Price
              </label>
              {livePrice && (
                <div className="flex items-center gap-1">
                  {[-2, -1, 1, 2].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => applyPercentOffset(pct)}
                      className="border border-[#E4E4E4] bg-[#F7F7F5] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#374151] hover:border-[#0055FF] hover:text-[#0055FF]"
                    >
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              id="target-price-input"
              type="number"
              step="any"
              min="0.00001"
              required
              value={targetPriceInput}
              onChange={(e) => setTargetPriceInput(e.target.value)}
              placeholder="Enter target price"
              className="min-h-11 w-full border border-[#D1D5DB] bg-white px-3 font-mono text-base font-bold tabular-nums text-[#0A0A0A] focus:border-[#0055FF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[#F0F0F0] pt-4 sm:grid-cols-2">
            <label className="flex min-h-11 cursor-pointer items-center justify-between border border-[#E4E4E4] px-3 py-2">
              <div>
                <span className="block text-xs font-semibold text-[#0A0A0A]">Recurring Alert</span>
                <span className="block text-[11px] text-[#6B7280]">Re-arm after cooldown</span>
              </div>
              <input
                type="checkbox"
                checked={repeat}
                onChange={(e) => setRepeat(e.target.checked)}
                className="h-4 w-4 accent-[#0055FF]"
              />
            </label>

            {repeat ? (
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
                  Cooldown Interval
                </label>
                <AppSelect
                  value={cooldownSeconds}
                  onChange={(e) => setCooldownSeconds(Number(e.target.value))}
                  className="min-h-11 w-full border border-[#D1D5DB] bg-white px-3 text-xs font-medium text-[#0A0A0A]"
                >
                  <option value={60}>1 minute</option>
                  <option value={300}>5 minutes</option>
                  <option value={900}>15 minutes</option>
                  <option value={3600}>1 hour</option>
                </AppSelect>
              </div>
            ) : (
              <div className="flex min-h-11 items-center border border-[#E4E4E4] bg-[#F7F7F5] px-3 text-xs text-[#4B5563]">
                Triggers once and marks alert completed.
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-[#F0F0F0] pt-4">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
              Delivery Channels
            </span>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border border-[#E4E4E4] px-3">
                <input
                  type="checkbox"
                  checked={pushEnabled}
                  onChange={(e) => setPushEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#0055FF]"
                />
                <span className="text-xs font-medium text-[#0A0A0A]">Firebase Push</span>
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border border-[#E4E4E4] px-3">
                <input
                  type="checkbox"
                  checked={inAppEnabled}
                  onChange={(e) => setInAppEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#0055FF]"
                />
                <span className="text-xs font-medium text-[#0A0A0A]">In-App Feed</span>
              </label>
            </div>

            {pushEnabled && pushPermission !== "granted" && (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#E4E4E4] bg-[#F7F7F5] px-3 py-2.5 text-xs">
                <span className="text-[#374151]">
                  {pushPermission === "denied"
                    ? "Browser notifications are blocked in site settings."
                    : "Allow browser notifications to receive push alerts."}
                </span>
                {pushPermission !== "denied" && (
                  <button
                    type="button"
                    disabled={enablingPush}
                    onClick={handleEnablePush}
                    className="min-h-9 border border-[#0055FF] bg-white px-3 text-xs font-semibold text-[#0055FF] hover:bg-[#0055FF] hover:text-white disabled:opacity-50"
                  >
                    {enablingPush ? "Enabling…" : "Enable Push"}
                  </button>
                )}
              </div>
            )}
            {pushEnabled && pushPermission === "granted" && (
              <p className="flex items-center gap-1.5 text-xs text-[#16835B]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Browser notification permission granted on this device.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="alert-note-input" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]">
              Alert Note (Optional)
            </label>
            <input
              id="alert-note-input"
              type="text"
              maxLength={160}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Key daily resistance breakout"
              className="min-h-10 w-full border border-[#D1D5DB] bg-white px-3 text-xs text-[#0A0A0A] focus:border-[#0055FF] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-xs font-medium text-[#B42318]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#E4E4E4] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 border border-[#D1D5DB] bg-white px-5 text-xs font-semibold uppercase tracking-wider text-[#374151] hover:bg-[#F9FAFB]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-11 items-center gap-2 bg-[#0055FF] px-6 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#0044CC] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{submitting ? "Saving…" : "Create Alert"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
