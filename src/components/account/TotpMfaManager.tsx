"use client";

import { useEffect, useState } from "react";
import { multiFactor, TotpMultiFactorGenerator, EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, type TotpSecret } from "firebase/auth";
import { useAuth, useUser } from "@/firebase";
import { CheckCircle2, Copy, KeyRound, Loader2, ShieldCheck, Smartphone } from "lucide-react";

export default function TotpMfaManager() {
  const { user } = useUser();
  const auth = useAuth();
  const [factorUid, setFactorUid] = useState("");
  const [factorName, setFactorName] = useState("");
  const [secret, setSecret] = useState<TotpSecret | null>(null);
  const [code, setCode] = useState("");
  const [reauthPassword, setReauthPassword] = useState("");
  const [needsPasswordReauth, setNeedsPasswordReauth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refreshFactors = async () => {
    if (!user) return;
    await user.reload();
    const enrolled = multiFactor(user).enrolledFactors.find(factor => factor.factorId === TotpMultiFactorGenerator.FACTOR_ID);
    setFactorUid(enrolled?.uid || "");
    setFactorName(enrolled?.displayName || "Authenticator app");
  };

  useEffect(() => { void refreshFactors().catch(() => setError("Could not load your multi-factor status. Refresh the page and try again.")); }, [user?.uid]);

  const generateEnrollmentSecret = async () => {
    if (!user) return;
    const session = await multiFactor(user).getSession();
    const generated = await TotpMultiFactorGenerator.generateSecret(session);
    setSecret(generated);
    setCode("");
    setNeedsPasswordReauth(false);
    setMessage("Add this account to your authenticator app using the secret key, then enter the current six-digit code.");
  };

  const beginEnrollment = async () => {
    if (!user || busy) return;
    setError(""); setMessage("");
    const hasPassword = user.providerData.some(provider => provider.providerId === "password");
    const hasGoogle = user.providerData.some(provider => provider.providerId === "google.com");
    if (hasPassword) { setNeedsPasswordReauth(true); return; }
    setBusy(true);
    try {
      if (hasGoogle) await reauthenticateWithPopup(user, new GoogleAuthProvider());
      await generateEnrollmentSecret();
    } catch (cause: any) {
      setError(cause?.code === "auth/operation-not-allowed"
        ? "Time-based authenticator MFA is not enabled for this Firebase Authentication project yet. Enable TOTP MFA in Firebase Authentication / Identity Platform settings, then retry."
        : cause?.code === "auth/requires-recent-login"
          ? "A fresh sign-in is required before adding an authenticator. Sign out and sign in again, then retry."
          : cause?.message || "Could not start authenticator setup.");
    } finally { setBusy(false); }
  };

  const confirmPasswordAndContinue = async () => {
    if (!user?.email || !reauthPassword || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, reauthPassword));
      setReauthPassword("");
      await generateEnrollmentSecret();
    } catch (cause: any) {
      setError(cause?.code === "auth/wrong-password" || cause?.code === "auth/invalid-credential"
        ? "The password could not be verified. Check it and try again."
        : cause?.message || "Could not verify your identity.");
    } finally { setBusy(false); }
  };

  const confirmEnrollment = async () => {
    if (!user || !secret || !/^\d{6}$/.test(code) || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(secret, code);
      await multiFactor(user).enroll(assertion, "Varban Markets authenticator");
      setSecret(null); setCode("");
      await refreshFactors();
      setMessage("Authenticator MFA is now enabled for this Firebase account.");
    } catch (cause: any) {
      setError(cause?.code === "auth/invalid-verification-code"
        ? "That authenticator code is invalid or expired. Wait for the next code and try again."
        : cause?.code === "auth/requires-recent-login"
          ? "For security, sign out and sign back in, then repeat authenticator setup."
          : cause?.message || "Authenticator enrollment failed.");
    } finally { setBusy(false); }
  };

  const disable = async () => {
    if (!user || !factorUid || busy) return;
    const confirmed = window.confirm("Disable authenticator multi-factor authentication for this account?");
    if (!confirmed) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await multiFactor(user).unenroll(factorUid);
      await refreshFactors();
      setMessage("Authenticator MFA has been disabled. Your account is now protected by its remaining sign-in methods.");
    } catch (cause: any) {
      setError(cause?.code === "auth/requires-recent-login"
        ? "A recent sign-in is required. Sign out, sign in again and retry."
        : cause?.message || "Could not disable authenticator MFA.");
    } finally { setBusy(false); }
  };

  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); setMessage("Copied to clipboard."); }
    catch { setError("Clipboard access was blocked. Select and copy the key manually."); }
  };

  if (!user || !auth) return null;
  return <section className="rounded-2xl border border-[#E4E4E4] bg-white p-6 shadow-sm sm:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F0F2F5] pb-5">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF3] text-[#16835B]"><ShieldCheck className="h-5 w-5" /></span><div><h3 className="text-sm font-bold text-[#101828]">Authenticator multi-factor authentication</h3><p className="mt-1 text-xs text-[#667085]">Use a time-based one-time password (TOTP) app for a second sign-in factor.</p></div></div>
      <span className={factorUid ? "border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-1.5 text-xs font-semibold text-[#067647]" : "border border-[#EAECF0] bg-[#F9FAFB] px-3 py-1.5 text-xs font-semibold text-[#667085]"}>{factorUid ? "Enabled" : "Not enabled"}</span>
    </div>
    <div className="mt-5 flex items-start gap-3 text-sm leading-6 text-[#475467]"><Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#667085]" /><p>Compatible with authenticator apps such as Google Authenticator, Microsoft Authenticator, 1Password and other TOTP clients. Your authenticator enrollment is stored by Firebase Authentication, not as a client-side profile flag.</p></div>
    {factorUid ? <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D1FADF] bg-[#F6FEF9] p-4"><div><p className="text-sm font-semibold text-[#101828]">{factorName}</p><p className="mt-1 text-xs text-[#667085]">This account requires an authenticator code when Firebase requests the second factor.</p></div><button type="button" disabled={busy} onClick={() => void disable()} className="min-h-10 border border-[#FDA29B] px-4 text-xs font-semibold text-[#B42318] hover:bg-[#FEF3F2] disabled:opacity-50">{busy ? "Please wait…" : "Disable MFA"}</button></div> : <div className="mt-5"><button type="button" disabled={busy} onClick={() => void beginEnrollment()} className="inline-flex min-h-11 items-center gap-2 bg-[#101828] px-5 text-xs font-semibold text-white hover:bg-[#344054] disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Set up authenticator</button></div>}
    {needsPasswordReauth && <form onSubmit={event => { event.preventDefault(); void confirmPasswordAndContinue(); }} className="mt-5 space-y-3 rounded-xl border border-[#D0D5DD] bg-[#F9FAFB] p-4"><div><h4 className="text-sm font-semibold text-[#101828]">Confirm your password</h4><p className="mt-1 text-xs leading-5 text-[#667085]">Firebase requires a recent authentication before adding a second factor.</p></div><input type="password" autoComplete="current-password" value={reauthPassword} onChange={event => setReauthPassword(event.target.value)} placeholder="Current account password" className="min-h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm text-[#101828]" /><div className="flex gap-2"><button type="submit" disabled={busy || !reauthPassword} className="min-h-10 bg-[#101828] px-4 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Verifying…" : "Verify and continue"}</button><button type="button" onClick={() => { setNeedsPasswordReauth(false); setReauthPassword(""); }} className="min-h-10 border border-[#D0D5DD] px-4 text-xs font-semibold text-[#344054]">Cancel</button></div></form>}
    {secret && <div className="mt-5 space-y-4 rounded-xl border border-[#D0D5DD] bg-[#F9FAFB] p-4">
      <div><h4 className="text-sm font-semibold text-[#101828]">1. Add Varban Markets to your authenticator</h4><p className="mt-1 text-xs leading-5 text-[#667085]">Choose manual setup / enter a setup key in your authenticator app. Account: {user.email || user.uid}. Type: Time-based (TOTP).</p></div>
      <div className="rounded-lg border border-[#D0D5DD] bg-white p-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-[#667085]">Secret key — keep private</p><div className="mt-2 flex items-center justify-between gap-3"><code className="break-all text-sm font-bold tracking-wider text-[#101828]">{secret.secretKey}</code><button type="button" onClick={() => void copy(secret.secretKey)} aria-label="Copy authenticator secret" className="shrink-0 p-2 text-[#475467] hover:bg-[#F2F4F7]"><Copy className="h-4 w-4" /></button></div></div>
      <div><p className="text-xs font-semibold text-[#101828]">2. Enter the current six-digit authenticator code</p><input value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" className="mt-2 min-h-12 w-full max-w-xs rounded-lg border border-[#D0D5DD] bg-white px-4 text-center font-mono text-lg tracking-[0.35em] text-[#101828] outline-none focus:border-[#175CD3]" /></div>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy || code.length !== 6} onClick={() => void confirmEnrollment()} className="inline-flex min-h-10 items-center gap-2 bg-[#067647] px-4 text-xs font-semibold text-white disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Verify and enable</button><button type="button" onClick={() => { setSecret(null); setCode(""); setError(""); }} className="min-h-10 border border-[#D0D5DD] px-4 text-xs font-semibold text-[#344054]">Cancel</button></div>
    </div>}
    {message && <p role="status" className="mt-4 flex items-start gap-2 text-xs leading-5 text-[#067647]"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{message}</p>}
    {error && <p role="alert" className="mt-4 text-xs leading-5 text-[#B42318]">{error}</p>}
    <p className="mt-5 border-t border-[#F0F2F5] pt-4 text-[11px] leading-5 text-[#667085]">Save your authenticator app and device securely. If you lose access, use Firebase-supported account recovery or contact support. Never share the setup key or one-time codes with anyone.</p>
  </section>;
}
