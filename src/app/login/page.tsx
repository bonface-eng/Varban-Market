"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { initializeFirebase } from "@/firebase";
import { signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, getMultiFactorResolver, TotpMultiFactorGenerator } from "firebase/auth";
import { evaluatePassword } from "@/app/lib/password-policy";
import { doc, getDoc, setDoc, collection, query, where, getDocs } from "firebase/firestore";
import { Eye, EyeOff, Loader2, ArrowLeft, AlertCircle } from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";

/**
 * @fileOverview Login Workspace (Firebase).
 * Enhanced with Google OAuth and Twilio Phone Auth.
 */

export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const { auth, db } = initializeFirebase();
  const requestedDestination = () => {
    if (typeof window === "undefined") return "/client/dashboard";
    const next = new URLSearchParams(window.location.search).get("next");
    if (!next || !next.startsWith("/client/") || next.startsWith("//") || next.includes("\\")) return "/client/dashboard";
    try {
      const destination = new URL(next, window.location.origin);
      return destination.origin === window.location.origin ? `${destination.pathname}${destination.search}${destination.hash}` : "/client/dashboard";
    } catch { return "/client/dashboard"; }
  };
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mfaResolver, setMfaResolver] = useState<any>(null);
  const [mfaCode, setMfaCode] = useState("");

  const completeSignIn = (destination: string) => {
    try { sessionStorage.setItem("varban_signin_success_destination", destination); } catch {}
    router.replace("/sign-in-success");
  };

  const captureMfaChallenge = (err: any) => {
    if (err?.code !== "auth/multi-factor-auth-required") return false;
    try {
      setMfaResolver(getMultiFactorResolver(auth, err));
      setMfaCode("");
      setError(null);
      return true;
    } catch { return false; }
  };

  const handleMfaSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!mfaResolver || !/^\d{6}$/.test(mfaCode) || loading) return;
    setLoading(true); setError(null);
    try {
      const hint = mfaResolver.hints.find((item: any) => item.factorId === TotpMultiFactorGenerator.FACTOR_ID);
      if (!hint) throw new Error("No supported authenticator factor was found for this account.");
      const assertion = TotpMultiFactorGenerator.assertionForSignIn(hint.uid, mfaCode);
      const result = await mfaResolver.resolveSignIn(assertion);
      if (!result.user.emailVerified) { router.replace("/verify-email?notice=verification-required&next=" + encodeURIComponent(requestedDestination())); return; }
      completeSignIn(requestedDestination());
    } catch (err: any) {
      setError(err?.code === "auth/invalid-verification-code" ? "That authenticator code is invalid or expired. Wait for a new code and try again." : err?.message || "Multi-factor verification failed.");
    } finally { setLoading(false); }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      if (!user.emailVerified) {
        setGoogleLoading(false);
        router.replace("/verify-email");
        return;
      }

      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        await setDoc(docRef, {
          balance: 0,
          equity: 0,
          currency: "USD",
          profile: {
            firstName: user.displayName?.split(' ')[0] || "Trader",
            lastName: user.displayName?.split(' ').slice(1).join(' ') || "",
            fullName: user.displayName || "Trader",
            email: user.email,
            country: "Global",
            createdAt: new Date().toISOString()
          },
          status: {
            verificationStatus: "Not Verified",
            role: "Trader",
            createdAt: new Date().toISOString()
          },
          referral: {
            code: `VRB-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
            referredBy: null
          },
          preferences: {
            language: "ENGLISH",
            timezone: "UTC+0",
            mfaEnabled: false
          }
        });
      }

      completeSignIn(requestedDestination());
    } catch (err: any) {
      if (captureMfaChallenge(err)) { setGoogleLoading(false); return; }
      setError(err.message || "Google Handshake Failed.");
      setGoogleLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!credential.user.emailVerified) {
        setLoading(false);
        router.replace("/verify-email?notice=verification-required&next=" + encodeURIComponent(requestedDestination()));
        return;
      }

      let destination = requestedDestination();
      if (!evaluatePassword(password).valid) {
        try { sessionStorage.setItem("varban_password_upgrade", "1"); } catch {}
        destination = "/client/account?tab=security";
      }

      completeSignIn(destination);

    } catch (err: any) {
      if (captureMfaChallenge(err)) { setLoading(false); return; }
      const errCode = String(err?.code || "");
      const messages: Record<string, string> = {
        "auth/invalid-credential": "The email address or password is incorrect. Check your details and try again.",
        "auth/wrong-password": "The email address or password is incorrect. Check your details and try again.",
        "auth/user-not-found": "The email address or password is incorrect. Check your details and try again.",
        "auth/invalid-email": "Enter a valid email address and try again.",
        "auth/user-disabled": "This account is currently disabled. Contact support@varbanmarkets.com for assistance.",
        "auth/too-many-requests": "Too many unsuccessful sign-in attempts. Please wait a moment before trying again or reset your password.",
        "auth/network-request-failed": "We could not reach the authentication service. Check your internet connection and try again.",
        "auth/account-exists-with-different-credential": "This email uses a different sign-in method. Try the Google sign-in option or use the method you originally registered with.",
      };
      setError(messages[errCode] || "We could not sign you in. Check your details and try again.");
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-full w-full items-center justify-center overflow-x-clip bg-[#F4F6F9] px-3 py-6 sm:px-4 sm:py-10">
      <section className="relative my-auto w-full min-w-0 max-w-md overflow-visible rounded-2xl border border-[#E5EAF0] bg-white px-4 py-6 shadow-[0_18px_55px_rgba(15,35,60,0.08)] sm:px-8 sm:py-8">
        <div className="mb-7 flex justify-end">
          <Link href="/" className="inline-flex min-h-10 items-center gap-1.5 text-[10px] font-semibold text-[#64748B] transition-colors hover:text-[#1D5D91]">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('auth.backToHome')}</span>
          </Link>
        </div>

        <div className="mb-6 space-y-1.5">
          <p className="text-[10px] font-bold tracking-[0.16em] text-[#64748B]">WELCOME BACK</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#122B49] sm:text-[28px]">Sign in to your account</h1>
          <p className="text-sm leading-6 text-[#64748B]">Access your trading workspace and manage your account.</p>
        </div>

        {mfaResolver && (
          <form onSubmit={handleMfaSignIn} className="mb-5 space-y-3 rounded-xl border border-[#D8E2ED] bg-[#F7FAFD] p-4">
            <div>
              <h2 className="text-sm font-semibold text-[#122B49]">Authenticator verification</h2>
              <p className="mt-1 text-xs leading-5 text-[#64748B]">Enter the current six-digit code from your authenticator app to complete sign-in.</p>
            </div>
            <input aria-label="Authenticator code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={mfaCode} onChange={event => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" className="min-h-12 w-full rounded-lg border border-[#D5DEE8] bg-white px-4 py-3 text-center font-mono text-lg tracking-[0.4em] text-[#122B49]" />
            <button type="submit" disabled={loading || mfaCode.length !== 6} className="flex min-h-12 w-full items-center justify-center rounded-lg bg-[#173F6B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#102D50] disabled:opacity-50">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify and sign in"}</button>
            <button type="button" onClick={() => { setMfaResolver(null); setMfaCode(""); setError(null); }} className="min-h-10 text-xs font-semibold text-[#475467] underline underline-offset-4">Cancel and return to password sign-in</button>
          </form>
        )}

        {error && (
          <div role="alert" className="mb-5 flex items-start gap-3 rounded-lg border border-[#C43D3D]/20 bg-[#C43D3D]/5 p-3 text-sm text-[#A83232]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-5">{error}</span>
          </div>
        )}

        <div className="space-y-5">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="flex min-h-12 w-full items-center justify-center gap-3 rounded-lg border border-[#D9E0E8] bg-white px-4 py-3 text-sm font-semibold text-[#26384D] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : (
              <>
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-[#E5EAF0]" />
            <span className="text-[10px] font-semibold tracking-[0.12em] text-[#94A3B8]">OR</span>
            <div className="h-px flex-1 bg-[#E5EAF0]" />
          </div>

          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-xs font-semibold text-[#334155]">{t('auth.email')}</label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@example.com"
                className="min-h-12 w-full rounded-lg border border-[#D9E0E8] bg-[#F8FAFC] px-3.5 py-3 text-sm text-[#122B49] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#1D5D91] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="login-password" className="block text-xs font-semibold text-[#334155]">{t('auth.password')}</label>
                <Link href="/forgot-password" title={t("auth.forgot")} className="min-h-8 inline-flex items-center text-xs font-semibold text-[#1D5D91] hover:underline">{t('auth.forgot')}</Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="min-h-12 w-full rounded-lg border border-[#D9E0E8] bg-[#F8FAFC] px-3.5 py-3 pr-12 text-sm text-[#122B49] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#1D5D91] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-[#EAF0F6]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#173F6B] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#102D50] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{t('auth.signIn')} <span aria-hidden="true">→</span></>}
            </button>
          </form>
        </div>

        <div className="mt-6 border-t border-[#E8EDF3] pt-5 text-center">
          <p className="text-sm text-[#64748B]">
            {t('auth.newToPlatform')}{" "}
            <Link href={"/register?next=" + encodeURIComponent(requestedDestination())} className="font-semibold text-[#1D5D91] underline decoration-[#1D5D91]/40 underline-offset-4 hover:decoration-[#1D5D91]">{t('auth.createAccount')}</Link>
          </p>
        </div>
      </section>
    </main>
  );
}