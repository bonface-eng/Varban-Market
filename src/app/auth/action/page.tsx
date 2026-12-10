"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { evaluatePassword } from "@/app/lib/password-policy";

type ActionStatus = "loading" | "ready" | "success" | "error";

function SupabaseRecoveryContent() {
  const params = useSearchParams();
  const supabase = createClient();
  const mode = params.get("mode") || "";
  const [status, setStatus] = useState<ActionStatus>("loading");
  const [message, setMessage] = useState("Checking your secure password-reset session…");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const passwordPolicy = useMemo(() => evaluatePassword(password), [password]);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (mode !== "recovery") {
        setStatus("error");
        setMessage("This account link is not supported. Request a fresh password-reset email.");
        return;
      }
      const { data, error } = await supabase.auth.getSession();
      if (!active) return;
      if (error || !data.session) {
        setStatus("error");
        setMessage("This password-reset link is invalid or expired. Request a fresh email and try again.");
        return;
      }
      setStatus("ready");
      setMessage("Choose a new password for your Skydale Global Market account.");
    })();
    return () => { active = false; };
  }, [mode, supabase]);

  const handlePasswordReset = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!passwordPolicy.valid) { setStatus("error"); setMessage("Your new password does not meet the account security requirements."); return; }
    if (password !== confirmPassword) { setStatus("error"); setMessage("The passwords do not match."); return; }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut();
      setStatus("success");
      setMessage("Your password has been updated. Sign in with your new password.");
    } catch (cause: any) {
      setStatus("error");
      setMessage(cause?.code === "weak_password" ? "Choose a stronger password that meets the requirements." : "We could not update your password. Request a fresh reset link and try again.");
    } finally { setSubmitting(false); }
  };

  return (
    <main className="flex min-h-[calc(100dvh-5rem)] items-center justify-center bg-[#F8F4EF] px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-[#E7E3E0] bg-white p-7 sm:p-10">
        <div className="mb-7 flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E7E3E0] bg-[#F8F4EF]"><ShieldCheck className="h-5 w-5 text-[#F36B0B]" /></span><div><p className="text-sm font-bold text-[#191719]">Skydale Global Market</p><p className="mt-0.5 text-xs text-[#777477]">Secure account recovery</p></div></div>
        {status === "loading" ? <div className="py-8 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-[#F36B0B]" /><p className="mt-4 text-sm text-[#777477]">{message}</p></div> : null}
        {status === "ready" ? <form onSubmit={handlePasswordReset} className="space-y-5"><h1 className="text-2xl font-bold tracking-tight text-[#191719]">Set a new password</h1><p className="text-sm text-[#777477]">Choose a strong password you have not used before.</p><label className="block"><span className="mb-1 block text-xs font-semibold text-[#191719]">New password</span><input required type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} className="min-h-11 w-full rounded-lg border border-[#E7E3E0] bg-white px-3 text-sm focus:border-[#F36B0B] focus:outline-none" /></label><label className="block"><span className="mb-1 block text-xs font-semibold text-[#191719]">Confirm new password</span><input required type="password" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} className="min-h-11 w-full rounded-lg border border-[#E7E3E0] bg-white px-3 text-sm focus:border-[#F36B0B] focus:outline-none" /></label><button disabled={submitting || !passwordPolicy.valid || password !== confirmPassword} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F36B0B] hover:bg-[#D95800] px-4 text-sm font-semibold text-white transition-colors disabled:opacity-50">{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Update password</button></form> : null}
        {status === "success" ? <div className="py-5 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-[#F36B0B]" /><h1 className="mt-3 text-xl font-bold text-[#191719]">Password updated</h1><p className="mt-2 text-sm text-[#777477]">{message}</p></div> : null}
        {status === "error" ? <div role="alert" className="rounded-lg border border-[#F3D1D4] bg-[#FDF2F3] p-4 text-sm text-[#DC2626]"><AlertCircle className="mr-2 inline h-4 w-4" />{message}</div> : null}
        <Link href="/login" className="mt-6 flex min-h-11 items-center justify-center text-xs font-semibold text-[#D95800] underline underline-offset-4 hover:text-[#191719]">Return to sign in</Link>
      </section>
    </main>
  );
}

export default function AuthActionPage() {
  return <Suspense fallback={<main className="flex min-h-[100dvh] items-center justify-center bg-[#F8F4EF]"><Loader2 className="h-7 w-7 animate-spin text-[#F36B0B]" /></main>}><SupabaseRecoveryContent /></Suspense>;
}
