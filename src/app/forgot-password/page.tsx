"use client";

import AppSelect from "@/components/ui/app-select";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

import placeholderImages from "@/app/lib/placeholder-images.json";
import { ArrowLeft, CheckCircle2, Mail, Loader2, AlertCircle, ShieldQuestion } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const QUESTIONS = [
  { id: "first_school", label: "What was the name of your first school?" },
  { id: "childhood_city", label: "In which town or city did you spend most of your childhood?" },
  { id: "first_pet", label: "What was the name of your first pet?" },
  { id: "memorable_teacher", label: "What was the surname of a teacher you remember?" },
  { id: "first_job", label: "What was your first job?" },
  { id: "childhood_friend", label: "What was the first name of a childhood friend?" },
  { id: "favourite_book", label: "What was the title of a book you remember from school?" },
  { id: "family_nickname", label: "What nickname did your family use for you?" },
];

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [mode, setMode] = useState<"email" | "questions">("email");
  const [answers, setAnswers] = useState([{ questionId: "", answer: "" }, { questionId: "", answer: "" }, { questionId: "", answer: "" }]);

  const handleEmailReset = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError(null);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/auth/action?mode=recovery")}`,
      });
      if (resetError) throw resetError;
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "We could not send a reset code. Please try again later.");
    } finally { setLoading(false); }
  };

  const handleQuestionRecovery = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError(null);
    try {
      const response = await fetch("/api/auth/security-recovery", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), entries: answers }),
      });
      if (!response.ok) throw new Error("Recovery is temporarily unavailable.");
      setSuccess(true);
    } catch {
      setError("Recovery is temporarily unavailable. Please try again later.");
    } finally { setLoading(false); }
  };

  const updateAnswer = (index: number, field: "questionId" | "answer", value: string) => {
    setAnswers(current => current.map((entry, i) => i === index ? { ...entry, [field]: value } : entry));
  };

  return (
    <div className="flex min-h-[calc(100dvh-5rem)] items-start justify-center overflow-x-clip bg-[#F8F4EF] px-4 py-8 lg:items-center lg:py-16">
      <div className="bg-white rounded-2xl border border-[#E7E3E0] max-w-4xl w-full shadow-[0_12px_36px_rgba(23,43,69,0.06)] flex overflow-hidden min-h-[560px] relative">
        <Link href="/login" className="absolute top-6 left-6 z-20 flex items-center space-x-1.5 text-xs font-semibold text-[#777477] hover:text-[#191719] transition-colors lg:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /><span>Back to sign in</span>
        </Link>
        <div className="hidden lg:block w-1/2 relative">
          <Image src={placeholderImages.auth.url} alt="Skydale Global Market Recovery" fill className="object-cover" priority sizes="50vw" data-ai-hint={placeholderImages.auth.hint}/>
          <div className="absolute inset-0 bg-[#191719]/55"></div>
          <div className="absolute bottom-10 left-10 right-10 z-10">
            <span className="text-xs font-semibold text-[#8CE790] block mb-2">Account recovery</span>
            <h2 className="text-2xl font-bold text-white tracking-tight leading-snug">Restore access to your trading workspace.</h2>
            <div className="w-10 h-1 rounded-full bg-[#F36B0B] mt-4"></div>
          </div>
        </div>
        <div className="w-full lg:w-1/2 p-7 sm:p-10 flex flex-col justify-center bg-white">
          <div className="border-b border-[#E7EFE8] pb-5 mb-6 mt-5 lg:mt-0">
            <h1 className="text-2xl font-bold tracking-tight text-[#191719] font-display">Reset password</h1>
            <p className="text-xs text-[#777477] mt-1">Secure identity verification for your Skydale Global Market account.</p>
          </div>
          {success ? (
            <div className="space-y-5">
              <div className="rounded-xl p-6 bg-[#F8F4EF]/60 border border-[#B9E5BC] text-center space-y-2.5">
                <CheckCircle2 className="w-8 h-8 text-[#F36B0B] mx-auto"/>
                <p className="text-sm font-semibold text-[#191719]">Check your email</p>
                <p className="text-xs text-[#777477] leading-relaxed">If the details matched an eligible account, Supabase has sent password-reset instructions to its registered email address. Follow the secure link to choose a new password.</p>
              </div>
              <Link href="/login" className="w-full btn-institutional-primary h-11 flex items-center justify-center space-x-2"><ArrowLeft className="w-4 h-4"/><span>Return to sign in</span></Link>
            </div>
          ) : <>
            <div className="grid grid-cols-2 gap-2.5 mb-5">
              <button type="button" onClick={() => { setMode("email"); setError(null); }} className={`rounded-xl border p-3 text-xs font-semibold transition-colors ${mode === "email" ? "border-[#F36B0B] bg-[#F8F4EF]/75 text-[#D95800]" : "border-[#E7E3E0] text-[#777477] hover:bg-[#F7FBF8]"}`}><Mail className="w-4 h-4 mx-auto mb-1"/>Email link</button>
              <button type="button" onClick={() => { setMode("questions"); setError(null); setSuccess(false); }} className={`rounded-xl border p-3 text-xs font-semibold transition-colors ${mode === "questions" ? "border-[#F36B0B] bg-[#F8F4EF]/75 text-[#D95800]" : "border-[#E7E3E0] text-[#777477] hover:bg-[#F7FBF8]"}`}><ShieldQuestion className="w-4 h-4 mx-auto mb-1"/>Security questions</button>
            </div>
            {error && <div role="alert" className="mb-5 rounded-xl p-3.5 bg-[#FDF2F3] border border-[#F3D1D4] text-xs font-medium text-[#DC2626] flex items-start gap-2.5"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5"/><span>{error}</span></div>}
            {mode === "email" ? (
              <form onSubmit={handleEmailReset} className="space-y-5">
                <label className="block"><span className="text-xs font-semibold text-[#191719] block mb-1.5">Registered email</span><span className="relative block"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full min-h-11 text-sm px-3.5 py-2.5 border border-[#E7E3E0] rounded-lg focus:outline-none focus:border-[#F36B0B] bg-white text-[#191719] pr-10" placeholder="trader@varbanmarkets.com"/><Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777477]"/></span></label>
                <p className="rounded-xl bg-[#F7FBF8] border border-[#E7E3E0] p-3.5 text-xs text-[#777477] leading-relaxed">A secure password-reset link will be sent to the registered email address.</p>
                <button type="submit" disabled={loading} className="w-full btn-institutional-primary h-11">{loading ? <span className="flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin"/>Sending…</span> : "Send recovery link"}</button>
              </form>
            ) : (
              <form onSubmit={handleQuestionRecovery} className="space-y-4">
                <label className="block"><span className="text-xs font-semibold text-[#191719] block mb-1.5">Registered email</span><input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full min-h-11 rounded-lg text-sm px-3.5 py-2.5 border border-[#E7E3E0] bg-white text-[#191719] focus:border-[#F36B0B] focus:outline-none" placeholder="trader@varbanmarkets.com"/></label>
                <p className="text-xs leading-relaxed text-[#777477]">Select the three questions you saved in Account Security and enter the answers exactly as you remember them. If the answers match a verified account, a password-reset email will be sent.</p>
                {answers.map((entry, index) => <div key={index} className="space-y-2 rounded-xl border border-[#E7E3E0] bg-[#F7FBF8] p-3.5">
                  <label className="block"><span className="text-xs font-semibold text-[#191719] block mb-1">Question {index + 1}</span><AppSelect required value={entry.questionId} onChange={e => updateAnswer(index, "questionId", e.target.value)} className="w-full rounded-lg border border-[#E7E3E0] bg-white px-3 py-2 text-xs text-[#191719]"><option value="">Choose your saved question</option>{QUESTIONS.map(q => <option key={q.id} value={q.id} disabled={answers.some((a, i) => i !== index && a.questionId === q.id)}>{q.label}</option>)}</AppSelect></label>
                  <label className="block"><span className="text-xs font-semibold text-[#191719] block mb-1">Answer</span><input type="password" required autoComplete="off" minLength={3} maxLength={120} value={entry.answer} onChange={e => updateAnswer(index, "answer", e.target.value)} className="w-full rounded-lg border border-[#E7E3E0] bg-white px-3 py-2 text-xs text-[#191719] focus:border-[#F36B0B] focus:outline-none" placeholder="Your answer"/></label>
                </div>)}
                <p className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs leading-relaxed text-[#B45309]">For privacy, this page always shows the same confirmation. Recovery is limited to five attempts per 15 minutes for the account and source IP. A verified email address is still required.</p>
                <button type="submit" disabled={loading || !email.includes("@") || answers.some(a => !a.questionId || a.answer.trim().length < 3)} className="w-full btn-institutional-primary h-11">{loading ? <span className="flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin"/>Verifying…</span> : "Verify and send reset link"}</button>
              </form>
            )}
          </>}
        </div>
      </div>
    </div>
  );
}
