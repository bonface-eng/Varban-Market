"use client";

import { Suspense, useEffect, useMemo, useState, FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  applyActionCode,
  checkActionCode,
  confirmPasswordReset,
  signOut,
  verifyPasswordResetCode,
} from "firebase/auth";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { initializeFirebase } from "@/firebase";
import { evaluatePassword } from "@/app/lib/password-policy";

type ActionStatus = "loading" | "ready" | "success" | "error";

function FirebaseActionContent() {
  const params = useSearchParams();
  const { auth } = initializeFirebase();
  const mode = params.get("mode") || "";
  const code = params.get("oobCode") || "";
  const [status, setStatus] = useState<ActionStatus>("loading");
  const [message, setMessage] = useState("Checking your secure account link…");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const passwordPolicy = useMemo(() => evaluatePassword(password), [password]);

  useEffect(() => {
    let active = true;
    const processAction = async () => {
      if (!code) {
        setStatus("error");
        setMessage("This link is incomplete. Request a new email from Varban Markets.");
        return;
      }
      try {
        if (mode === "resetPassword") {
          const address = await verifyPasswordResetCode(auth, code);
          if (!active) return;
          setEmail(address);
          setStatus("ready");
          setMessage("Choose a new password for your Varban Markets account.");
          return;
        }

        if (mode === "verifyEmail" || mode === "recoverEmail" || mode === "verifyAndChangeEmail" || mode === "verifyBeforeChangeEmail") {
          await checkActionCode(auth, code);
          await applyActionCode(auth, code);
          if (auth.currentUser) {
            try {
              await auth.currentUser.reload();
              await signOut(auth);
            } catch {
              // The action is already applied; a missing local session must not invalidate it.
            }
          }
          if (!active) return;
          setStatus("success");
          setMessage(
            mode === "verifyEmail"
              ? "Your email address has been verified. You can now sign in securely."
              : mode === "recoverEmail"
                ? "Your previous email address has been restored."
                : "Your email address has been updated successfully."
          );
          return;
        }

        setStatus("error");
        setMessage("This account action is not supported or the link is invalid.");
      } catch (error: any) {
        if (!active) return;
        const code = error?.code || "";
        const detail =
          code.includes("expired") ? "This link has expired. Request a new email and try again."
          : code.includes("invalid-action-code") ? "This link has already been used or is invalid. Request a new one if you still need help."
          : code.includes("user-disabled") ? "This account is currently disabled. Contact Varban Markets support."
          : "We could not complete this account action. Request a fresh email and try again.";
        setStatus("error");
        setMessage(detail);
      }
    };
    void processAction();
    return () => { active = false; };
  }, [auth, code, mode]);

  const handlePasswordReset = async (event: FormEvent) => {
    event.preventDefault();
    if (!code || submitting) return;
    if (!passwordPolicy.valid) {
      setStatus("error");
      setMessage("Your new password does not meet the account security requirements.");
      return;
    }
    if (password !== confirmPassword) {
      setStatus("error");
      setMessage("The passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, code, password);
      setStatus("success");
      setMessage("Your password has been updated. You can now sign in with your new password.");
    } catch (error: any) {
      setStatus("error");
      setMessage(
        error?.code?.includes("expired")
          ? "This password reset link has expired. Request a new password reset email."
          : "We could not reset your password. Request a new link and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-[calc(100dvh-5rem)] items-center justify-center bg-[#F7F7F5] px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-[#E4E4E4] bg-white p-7 shadow-sm sm:p-10">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E4E4] bg-[#F7F7F5]">
            <ShieldCheck className="h-5 w-5 text-[#0055FF]" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0A0A0A]">Varban Markets</p>
            <p className="mt-1 text-[11px] text-[#6B7280]">Secure account services</p>
          </div>
        </div>

        {status === "loading" ? (
          <div className="py-8 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#0055FF]" />
            <p className="mt-4 text-sm text-[#6B7280]">{message}</p>
          </div>
        ) : null}

        {status !== "loading" ? (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              {status === "success" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : status === "error" ? <AlertCircle className="h-5 w-5 text-[#C43D3D]" /> : <ShieldCheck className="h-5 w-5 text-[#0055FF]" />}
              <h1 className="text-lg font-bold tracking-tight text-[#0A0A0A]">
                {mode === "resetPassword" ? "Reset your password" : status === "success" ? "Action completed" : "Account action"}
              </h1>
            </div>
            <p role="status" className="text-sm leading-relaxed text-[#6B7280]">{message}</p>

            {mode === "resetPassword" && status === "ready" ? (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-[#374151]">Account email</label>
                  <input id="reset-email" value={email} readOnly className="w-full rounded-xl border border-[#E4E4E4] bg-[#F7F7F5] px-3 py-3 text-sm text-[#6B7280]" />
                </div>
                <div>
                  <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-[#374151]">New password</label>
                  <input id="new-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-xl border border-[#E4E4E4] bg-white px-3 py-3 text-sm outline-none focus:border-[#0055FF]" />
                </div>
                <div>
                  <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold text-[#374151]">Confirm new password</label>
                  <input id="confirm-password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="w-full rounded-xl border border-[#E4E4E4] bg-white px-3 py-3 text-sm outline-none focus:border-[#0055FF]" />
                </div>
                <ul className="grid grid-cols-1 gap-1 text-xs text-[#6B7280] sm:grid-cols-2">
                  {passwordPolicy.checks.map((check) => <li key={check.id} className={check.met ? "text-emerald-700" : ""}>{check.met ? "✓ " : "• "}{check.label}</li>)}
                </ul>
                <button disabled={submitting || !passwordPolicy.valid || password !== confirmPassword} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#0055FF] px-4 text-sm font-bold text-white hover:bg-[#0044CC] disabled:cursor-not-allowed disabled:opacity-50">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update password"}
                </button>
              </form>
            ) : null}

            {status === "error" ? (
              <p className="rounded-xl border border-[#C43D3D]/20 bg-[#C43D3D]/5 p-3 text-xs text-[#A52F2F]">For your security, verification links can only be used once and may expire.</p>
            ) : null}
            {status === "success" || status === "error" ? (
              <Link href={mode === "resetPassword" && status === "error" ? "/forgot-password" : "/login"} className="flex min-h-12 items-center justify-center rounded-xl bg-[#0A0A0A] px-4 text-sm font-bold text-white hover:bg-[#0055FF]">
                {status === "success" ? "Continue to sign in" : mode === "resetPassword" ? "Request another reset link" : "Return to sign in"}
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}

export default function FirebaseActionPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F7F5]"><Loader2 className="h-7 w-7 animate-spin text-[#0055FF]" /></main>}><FirebaseActionContent /></Suspense>;
}
