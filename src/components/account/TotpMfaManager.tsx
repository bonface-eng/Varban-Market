"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Copy, KeyRound, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/use-user";

export default function TotpMfaManager() {
  const { user } = useUser();
  const supabase = createClient();
  const [factorId, setFactorId] = useState("");
  const [factorName, setFactorName] = useState("Authenticator app");
  const [secret, setSecret] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refreshFactors = async () => {
    const { data, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) throw listError;
    const factor = data.totp.find((entry) => entry.status === "verified");
    setFactorId(factor?.id || "");
    setFactorName(factor?.friendly_name || "Authenticator app");
  };

  useEffect(() => {
    if (user) void refreshFactors().catch(() => setError("Could not load your multi-factor status. Refresh the page and try again."));
  }, [user?.id]);

  const beginEnrollment = async () => {
    if (!user || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Skydale Global Market authenticator" });
      if (enrollError) throw enrollError;
      setFactorId(data.id);
      setSecret(data.totp.secret);
      setQrCode(data.totp.qr_code);
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: data.id });
      if (challengeError) throw challengeError;
      setChallengeId(challenge.id);
      setCode("");
      setMessage("Scan the QR code or enter the setup key, then verify a current six-digit code.");
    } catch (cause: any) {
      setError(cause?.message || "Could not start authenticator setup.");
    } finally { setBusy(false); }
  };

  const confirmEnrollment = async () => {
    if (!factorId || !challengeId || !/^\d{6}$/.test(code) || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
      if (verifyError) throw verifyError;
      setSecret(""); setQrCode(""); setChallengeId(""); setCode("");
      await refreshFactors();
      setMessage("Authenticator MFA is enabled for this Supabase account.");
    } catch (cause: any) {
      setError(cause?.message || "That authenticator code is invalid or expired.");
    } finally { setBusy(false); }
  };

  const disable = async () => {
    if (!factorId || busy || !window.confirm("Disable authenticator multi-factor authentication for this account?")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId });
      if (removeError) throw removeError;
      await refreshFactors();
      setMessage("Authenticator MFA has been disabled.");
    } catch (cause: any) {
      setError(cause?.message || "Could not disable MFA. A recent sign-in may be required.");
    } finally { setBusy(false); }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(secret); setMessage("Copied to clipboard."); }
    catch { setError("Clipboard access was blocked. Select and copy the key manually."); }
  };

  if (!user) return null;
  return <section className="rounded-xl border border-[#E7E3E0] bg-white p-6">
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7EFE8] pb-4">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8F4EF] text-[#F36B0B]"><ShieldCheck className="h-5 w-5" /></span><div><h3 className="text-sm font-semibold text-[#191719]">Authenticator multi-factor authentication</h3><p className="mt-0.5 text-xs text-[#777477]">Use a time-based one-time password (TOTP) app for a second sign-in factor.</p></div></div>
      <span className={factorId ? "rounded-full border border-[#B9E5BC] bg-[#F8F4EF] px-3 py-1 text-xs font-semibold text-[#D95800]" : "rounded-full border border-[#E7E3E0] bg-[#F8F4EF] px-3 py-1 text-xs font-semibold text-[#777477]"}>{factorId ? "Enabled" : "Not enabled"}</span>
    </div>
    <div className="mt-4 flex items-start gap-2.5 text-xs leading-5 text-[#191719]"><Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#777477]" /><p>Authenticator enrollment and verification are stored by Supabase Auth.</p></div>
    {factorId && !secret ? <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#B9E5BC] bg-[#F2FAF3] p-4"><div><p className="text-sm font-semibold text-[#191719]">{factorName}</p><p className="mt-0.5 text-xs text-[#777477]">An authenticator code is required when Supabase requests the second factor.</p></div><button type="button" disabled={busy} onClick={() => void disable()} className="h-9 rounded-lg border border-[#F3D1D4] bg-white px-4 text-xs font-semibold text-[#DC2626] hover:bg-[#FDF2F3] disabled:opacity-50">{busy ? "Please wait…" : "Disable MFA"}</button></div> : !secret ? <div className="mt-4"><button type="button" disabled={busy} onClick={() => void beginEnrollment()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F36B0B] px-5 text-xs font-semibold text-white hover:bg-[#D95800] disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Set up authenticator</button></div> : null}
    {secret && <div className="mt-4 space-y-4 rounded-xl border border-[#E7E3E0] bg-[#F7FBF8] p-4">
      <div><h4 className="text-sm font-semibold text-[#191719]">1. Add Skydale Global Market to your authenticator</h4><p className="mt-1 text-xs leading-5 text-[#777477]">Account: {user.email || user.id}. Type: Time-based (TOTP).</p></div>
      {qrCode && <img src={qrCode} alt="Scan this QR code with your authenticator app" className="h-40 w-40 rounded-lg border border-[#E7E3E0] bg-white p-2" />}
      <div className="rounded-lg border border-[#E7E3E0] bg-white p-3"><p className="text-[11px] font-medium text-[#777477]">Secret key — keep private</p><div className="mt-1.5 flex items-center justify-between gap-3"><code className="break-all text-sm font-bold tracking-wider text-[#191719]">{secret}</code><button type="button" onClick={() => void copy()} aria-label="Copy authenticator secret" className="shrink-0 rounded-md p-2 text-[#191719] hover:bg-[#F8F4EF]"><Copy className="h-4 w-4" /></button></div></div>
      <div><p className="text-xs font-semibold text-[#191719]">2. Enter the current six-digit authenticator code</p><input value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" className="mt-2 min-h-11 w-full max-w-xs rounded-lg border border-[#E7E3E0] bg-white px-4 text-center font-mono text-lg tracking-[0.35em] text-[#191719] outline-none focus:border-[#F36B0B]" /></div>
      <button type="button" disabled={busy || code.length !== 6} onClick={() => void confirmEnrollment()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F36B0B] px-4 text-xs font-semibold text-white hover:bg-[#D95800] disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Verify and enable</button>
    </div>}
    {message && <p role="status" className="mt-4 flex items-start gap-2 text-xs leading-5 text-[#D95800]"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F36B0B]" />{message}</p>}
    {error && <p role="alert" className="mt-4 text-xs leading-5 text-[#DC2626]">{error}</p>}
    <p className="mt-4 border-t border-[#E7EFE8] pt-3.5 text-[11px] leading-5 text-[#777477]">Save your authenticator app and device securely. Never share the setup key or one-time codes.</p>
  </section>;
}
