"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Upload, UserRound, X } from "lucide-react";
import { doc, setDoc } from "firebase/firestore";
import { useFirestore, useUser } from "@/firebase";

type Props = { profile: any; onChange: (next: any) => void };

export default function ProfileImageManager({ profile, onChange }: Props) {
  const { user } = useUser();
  const db = useFirestore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const uploadedUrl = profile?.profile?.photoUrl || "";
  const googleUrl = user?.photoURL || "";
  const avatarUrl = uploadedUrl || googleUrl;
  const fullName = profile?.profile?.fullName || user?.displayName || user?.email?.split("@")[0] || "Trader";
  const initials = String(fullName).trim().split(/\s+/).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase() || "VM";

  const upload = async (file?: File) => {
    if (!file || !user || !db || busy) return;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
      setError("Your profile image must be smaller than 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const token = await user.getIdToken();
      const form = new FormData();
      form.append("file", file, file.name);
      form.append("purpose", "profile");
      const response = await fetch("/api/storage/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || typeof result.photoUrl !== "string" || typeof result.key !== "string") {
        throw new Error(result.error || "The profile image could not be uploaded.");
      }
      const nextProfile = { ...(profile?.profile || {}), photoUrl: result.photoUrl, photoKey: result.key };
      await setDoc(doc(db, "users", user.uid), { profile: nextProfile }, { merge: true });
      onChange({ ...(profile || {}), profile: nextProfile });
    } catch (uploadError: any) {
      setError(uploadError?.message || "Upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const remove = async () => {
    if (!user || !db || busy || !uploadedUrl) return;
    setBusy(true);
    setError("");
    try {
      const nextProfile = { ...(profile?.profile || {}), photoUrl: null, photoKey: null };
      await setDoc(doc(db, "users", user.uid), { profile: nextProfile }, { merge: true });
      onChange({ ...(profile || {}), profile: nextProfile });
    } catch {
      setError("The uploaded photo could not be removed. Please retry.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#DCE5F0] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#0B2A52] text-xl font-bold text-white shadow-[0_0_0_1px_#D7E2F0]">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Your account profile" referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center">{initials}</span>
          )}
          <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#1768C4]"><Camera className="h-3 w-3 text-white" /></span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#10233F]">Profile photo</p>
          <p className="mt-1 text-xs leading-5 text-[#718096]">
            {uploadedUrl ? "Your uploaded photo is active." : googleUrl ? "Using your Google account photo until you upload one." : "Your initials are shown until you add a photo."}
          </p>
          <p className="mt-1 text-[10px] text-[#8A98AA]">JPG, PNG or WebP · Maximum 5 MB</p>
        </div>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose profile photo" onChange={(event) => void upload(event.target.files?.[0])} />
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0759C7] px-4 text-xs font-semibold text-white transition hover:bg-[#0649A3] disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploadedUrl ? "Change photo" : "Upload photo"}
        </button>
        {uploadedUrl && <button type="button" disabled={busy} onClick={() => void remove()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#DCE5F0] px-4 text-xs font-semibold text-[#52647A] hover:bg-[#F5F8FC] disabled:opacity-60"><X className="h-4 w-4" />Remove upload</button>}
      </div>
      {error && <p role="alert" className="mt-3 text-xs font-medium text-[#B42318]">{error}</p>}
    </section>
  );
}
