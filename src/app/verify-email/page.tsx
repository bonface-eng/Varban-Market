"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, MailCheck, RefreshCw } from "lucide-react";
import { useUser } from "@/firebase";
import { createClient } from "@/lib/supabase/client";
import { useSearchParams } from "next/navigation";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useUser();
  const supabase = createClient();
  const pendingEmail = searchParams.get("email") || "";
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
      const { data, error: refreshError } = await supabase.auth.getUser();
      if (refreshError) throw refreshError;
      if (data.user?.email_confirmed_at) {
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
    const email = user?.email || pendingEmail;
    if (!email || sending || cooldown > 0) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(getDestination())}` },
      });
      if (resendError) throw resendError;
      setCooldown(60);
      setNotice("A fresh verification email has been sent to " + email + ".");
    } catch (sendError: any) {
      setError(
        sendError?.status === 429
          ? "Too many requests. Wait a little before requesting another email."
          : "We could not send the verification email. Please try again shortly."
      );
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <main className="flex min-h-[calc(100dvh-5rem)] items-center justify-center bg-[#F8F4EF]"><Loader2 className="h-7 w-7 animate-spin text-[#F36B0B]" /></main>;
  }

  return (
    <main className="flex min-h-[calc(100dvh-5rem)] items-center justify-center bg-[#F8F4EF] px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-[#E7E3E0] bg-white p-7 shadow-[0_12px_36px_rgba(23,43,69,0.06)] sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F8F4EF]">
          <MailCheck className="h-7 w-7 text-[#F36B0B]" />
        </div>
        <div className="mt-5 space-y-2 text-center">
          <p className="text-xs font-semibold text-[#D95800]">Skydale Global Market account security</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#191719]">Verify your email address</h1>
          <p className="text-sm leading-relaxed text-[#777477]">
          {(user?.email || pendingEmail) ? <>A verification link has been sent to <strong className="text-[#191719]">{user?.email || pendingEmail}</strong>. Open that email and select <strong className="text-[#191719]">Verify Email Address</strong> before signing in to the authenticated trading platform.</> : "Sign in to your account to request a verification email and continue."}
          </p>
          {(user?.email || pendingEmail) && (
            <p role="status" className="mt-3 rounded-xl border border-[#B9E5BC] bg-[#F8F4EF]/60 px-4 py-3 text-xs leading-relaxed text-[#191719]">
              Check your inbox and spam folder. If the message has not arrived, use Resend verification email below.
            </p>
          )}
        </div>

        {error ? <div role="alert" className="mt-5 flex gap-2 rounded-xl border border-[#F3D1D4] bg-[#FDF2F3] p-3.5 text-xs text-[#DC2626]"><AlertCircle className="h-4 w-4 shrink-0" />{error}</div> : null}
        {notice ? <div role="status" className="mt-5 flex gap-2 rounded-xl border border-[#B9E5BC] bg-[#F8F4EF] p-3.5 text-xs text-[#D95800]"><CheckCircle2 className="h-4 w-4 shrink-0 text-[#F36B0B]" />{notice}</div> : null}

        {user || pendingEmail ? (
          <div className="mt-6 space-y-3">
            <button onClick={resend} disabled={sending || cooldown > 0} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#E7E3E0] bg-white px-4 text-xs font-semibold text-[#191719] hover:border-[#F36B0B] hover:bg-[#F7FBF8] disabled:cursor-not-allowed disabled:opacity-50">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {cooldown > 0 ? "Resend available in " + cooldown + "s" : "Resend verification email"}
            </button>
            <button onClick={refreshVerification} disabled={checking} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F36B0B] px-4 text-xs font-semibold text-white hover:bg-[#D95800] disabled:opacity-50">
              {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              I have verified my email
            </button>
          </div>
        ) : (
          <Link href="/login" className="mt-6 flex min-h-11 items-center justify-center rounded-lg bg-[#F36B0B] px-4 text-xs font-semibold text-white hover:bg-[#D95800]">Go to sign in</Link>
        )}

        <p className="mt-6 text-center text-xs text-[#777477]">Need assistance? <a href="mailto:support@varbanmarkets.com" className="font-semibold text-[#D95800] hover:underline">Contact support</a></p>
      </section>
    </main>
  );
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<main className="flex min-h-[calc(100dvh-5rem)] items-center justify-center bg-[#F8F4EF]"><Loader2 className="h-7 w-7 animate-spin text-[#F36B0B]" /></main>}><VerifyEmailContent /></Suspense>;
}
