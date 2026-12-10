'use client';

import { useEffect, useState } from "react";
import { Bell, CheckCircle2, ChevronDown, MapPin, Mic, ShieldCheck, X } from "lucide-react";

type PermissionName = "notifications" | "geolocation" | "camera" | "microphone";
type PermissionState = "granted" | "denied" | "prompt" | "unsupported";

const LABELS: Record<PermissionName, string> = {
  notifications: "Notifications",
  geolocation: "Location",
  camera: "Camera",
  microphone: "Microphone",
};

export default function MobilePermissionAudit() {
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [states, setStates] = useState<Record<PermissionName, PermissionState>>({
    notifications: "unsupported", geolocation: "unsupported", camera: "unsupported", microphone: "unsupported",
  });

  useEffect(() => {
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    let cancelled = false;
    const audit = async () => {
      const next = {} as Record<PermissionName, PermissionState>;
      for (const name of Object.keys(LABELS) as PermissionName[]) {
        try {
          if (name === "notifications") {
            next[name] = "Notification" in window ? Notification.permission as PermissionState : "unsupported";
          } else if (navigator.permissions?.query) {
            const result = await navigator.permissions.query({ name: name as PermissionName });
            next[name] = result.state as PermissionState;
          } else {
            next[name] = "unsupported";
          }
        } catch {
          next[name] = "unsupported";
        }
      }
      if (!cancelled) {
        setStates(next);
        setVisible(sessionStorage.getItem("varban-mobile-permission-audit-dismissed") !== "1");
      }
    };
    void audit();
    return () => { cancelled = true; };
  }, []);

  const requestNotifications = async () => {
    if (!("Notification" in window)) return;
    const permission = await Notification.requestPermission();
    setStates(current => ({ ...current, notifications: permission as PermissionState }));
  };

  if (!visible) return null;
  const optionalCount = Object.values(states).filter(s => s === "granted").length;
  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] left-3 right-3 z-[850] mx-auto max-w-md rounded-2xl border border-[#E7E3E0] bg-white p-3 shadow-[0_12px_36px_rgba(16,24,40,.18)]">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-[#F8F4EF] p-2 text-[#191719]"><ShieldCheck className="h-4 w-4"/></div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[#191719]">Device permissions check</p>
          <p className="mt-1 text-[10px] leading-4 text-[#777477]">Skydale checked optional device access. Trading does not require location, camera or microphone access.</p>
        </div>
        <button type="button" aria-label="Dismiss device permissions check" onClick={() => {sessionStorage.setItem("varban-mobile-permission-audit-dismissed","1");setVisible(false);}} className="rounded-lg p-1 text-[#777477] hover:bg-[#F8F4EF]"><X className="h-4 w-4"/></button>
      </div>
      <button type="button" onClick={() => setExpanded(v => !v)} className="mt-3 flex w-full items-center justify-between rounded-lg border border-[#E7EFE8] px-3 py-2 text-left text-[10px] font-semibold text-[#191719]">
        <span>{optionalCount} optional permissions granted · Review details</span><ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}/>
      </button>
      {expanded && <div className="mt-2 space-y-2">
        {(Object.keys(LABELS) as PermissionName[]).map(name => {
          const state = states[name];
          const Icon = name === "notifications" ? Bell : name === "geolocation" ? MapPin : name === "camera" ? ShieldCheck : Mic;
          return <div key={name} className="flex items-center justify-between gap-3 rounded-lg bg-[#F7FBF7] px-3 py-2">
            <span className="flex items-center gap-2 text-[10px] font-medium text-[#191719]"><Icon className="h-3.5 w-3.5 text-[#777477]"/>{LABELS[name]}</span>
            <span className="text-[9px] font-semibold capitalize text-[#777477]">{state === "prompt" ? "Not requested" : state}</span>
          </div>;
        })}
        {states.notifications === "prompt" && <button type="button" onClick={requestNotifications} className="w-full rounded-lg bg-[#191719] px-3 py-2.5 text-[10px] font-semibold text-white">Enable notifications</button>}
        <p className="text-[9px] leading-4 text-[#777477]">Permissions are never requested automatically. Enable notifications only if you want trade and account alerts. Location, camera and microphone are not required by the current trading experience.</p>
      </div>}
    </div>
  );
}
