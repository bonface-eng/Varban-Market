"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { reload } from "firebase/auth";
import { AlertCircle, CheckCircle2, Loader2, MailCheck, RefreshCw } from "lucide-react";
import { initializeFirebase, useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";

export default function VerifyEmailPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const { auth } = initializeFirebase();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const getDestination = () => {
    const next = new URLSearchParams(window.location.search).get("next");
    if (!next || !next.startsWith("/client/") || next.startsWith("//") || next.includes("\\")) return "/client/dashboard";
    try {
      const parsed = new URL(next, window.location.origin);
      return parsed.origin === window.location.origin ? parsed.pathname + parsed.search + parsed.hash : "/client/dashboard";
    } catch {
      return "/client/dashboard";
    }
  };

  const refreshVerification = async () => {
    setChecking(true);
    setError("");
    setNotice("");
    try {
      const current = auth.currentUser;
      if (!current) {
        setError("Your sign-in session is no longer active. Sign in again after verifying your email.");
        return;
      }
      await reload(current);
      if (current.emailVerified) {
        await current.getIdToken(true);
        router.replace(getDestination());
      } else {
        setNotice("Your email is not verified yet. Open the verification email, then check again.");
      }
    } catch {
      setError("We could not refresh your verification status. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  const resend = async () => {
    const current = auth.currentUser;
    if (!current || sending || cooldown > 0) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const response = await authFetch(current, "/api/auth/email-verification/resend", { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Verification email could not be sent.");
      setCooldown(60);
      setNotice("A fresh verification email has been sent to " + (current.email || "your email address") + ".");
    } catch (sendError: any) {
      setError(
        sendError?.code === "auth/too-many-requests"
          ? "Too many requests. Wait a little before requesting another email."
          : "We could not send the verification email. Please try again shortly."
      );
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <main className="flex min-h-[calc(100dvh-5rem)] items-center justify-center bg-[#F7F7F5]"><Loader2 className="h-7 w-7 animate-spin text-[#0055FF]" /></main>;
  }

  return (
    <main className="flex min-h-[calc(100dvh-5rem)] items-center justify-center bg-[#F7F7F5] px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-[#E4E4E4] bg-white p-7 shadow-sm sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#0055FF]/20 bg-[#0055FF]/5">
          <MailCheck className="h-7 w-7 text-[#0055FF]" />
        </div>
        <div className="mt-5 space-y-2 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0055FF]">Varban Markets account security</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">Verify your email address</h1>
          <p className="text-sm leading-relaxed text-[#6B7280]">
            {user?.email ? <>A verification link has been sent to <strong className="text-[#0A0A0A]">{user.email}</strong>. Open that email and select <strong className="text-[#0A0A0A]">Verify Email Address</strong> before signing in to the authenticated trading platform.</> : "Sign in to your account to request a verification email and continue."}
          </p>
          {user?.email && (
            <p role="status" className="mt-3 rounded-xl border border-[#0055FF]/20 bg-[#0055FF]/5 px-4 py-3 text-xs leading-relaxed text-[#244A8F]">
              Check your inbox and spam folder. If the message has not arrived, use Resend verification email below.
            </p>
          )}
        </div>

        {error ? <div role="alert" className="mt-5 flex gap-2 rounded-xl border border-[#C43D3D]/20 bg-[#C43D3D]/5 p-3 text-xs text-[#A52F2F]"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div> : null}
        {notice ? <div role="status" className="mt-5 flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0" />{notice}</div> : null}

        {user ? (
          <div className="mt-6 space-y-3">
            <button onClick={resend} disabled={sending || cooldown > 0} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#E4E4E4] bg-white px-4 text-sm font-bold text-[#0A0A0A] hover:border-[#0055FF] disabled:cursor-not-allowed disabled:opacity-50">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {cooldown > 0 ? "Resend available in " + cooldown + "s" : "Resend verification email"}
            </button>
            <button onClick={refreshVerification} disabled={checking} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0055FF] px-4 text-sm font-bold text-white hover:bg-[#0044CC] disabled:opacity-50">
              {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              I have verified my email
            </button>
          </div>
        ) : (
          <Link href="/login" className="mt-6 flex min-h-12 items-center justify-center rounded-xl bg-[#0055FF] px-4 text-sm font-bold text-white hover:bg-[#0044CC]">Go to sign in</Link>
        )}

        <p className="mt-6 text-center text-xs text-[#6B7280]">Need assistance? <a href="mailto:support@varbanmarkets.com" className="font-semibold text-[#0055FF] underline underline-offset-4">Contact support</a></p>
      </section>
    </main>
  );
}
