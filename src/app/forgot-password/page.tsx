"use client";

import AppSelect from "@/components/ui/app-select";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

import placeholderImages from "@/app/lib/placeholder-images.json";
import { ArrowLeft, CheckCircle2, Mail, Loader2, AlertCircle, ShieldQuestion } from "lucide-react";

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
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mode, setMode] = useState<"email" | "questions">("email");
  const [answers, setAnswers] = useState([{ questionId: "", answer: "" }, { questionId: "", answer: "" }, { questionId: "", answer: "" }]);

  const handleEmailReset = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError(null);
    try {
      const response = await fetch("/api/auth/password-otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request-reset", email: email.trim() }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not request a reset code.");
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "We could not send a reset code. Please try again later.");
    } finally { setLoading(false); }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError(null);
    if (newPassword !== confirmPassword) { setError("The passwords do not match."); setLoading(false); return; }
    try {
      const response = await fetch("/api/auth/password-otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "confirm-reset", email: email.trim(), code: otpCode, password: newPassword }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The reset code could not be verified.");
      setSuccess(false);
      setError(null);
      window.location.assign("/login?passwordReset=1");
    } catch (err: any) {
      setError(err?.message || "The reset code could not be verified.");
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
    <div className="flex min-h-[calc(100dvh-5rem)] items-start justify-center overflow-x-clip bg-[#F7F7F5] px-4 py-8 lg:items-center lg:py-16">
      <div className="bg-white border border-[#E4E4E4] max-w-4xl w-full shadow-lg flex overflow-hidden min-h-[600px] relative">
        <Link href="/login" className="absolute top-6 left-6 z-20 flex items-center space-x-2 text-[10px] font-bold uppercase tracking-widest text-[#6B7280] hover:text-[#0A0A0A] transition-colors lg:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /><span>Back to Sign In</span>
        </Link>
        <div className="hidden lg:block w-1/2 relative">
          <Image src={placeholderImages.auth.url} alt="Varban Markets Recovery" fill className="object-cover" priority sizes="50vw" data-ai-hint={placeholderImages.auth.hint}/>
          <div className="absolute inset-0 bg-black/30"></div>
          <div className="absolute bottom-12 left-12 right-12 z-10">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#0055FF] block mb-2">Account Recovery</span>
            <h2 className="text-2xl font-bold uppercase text-white tracking-tight leading-tight">Restore access to your trading workspace.</h2>
            <div className="w-12 h-1 bg-[#0055FF] mt-4"></div>
          </div>
        </div>
        <div className="w-full lg:w-1/2 p-8 sm:p-12 flex flex-col justify-center bg-white">
          <div className="border-b border-[#E4E4E4] pb-6 mb-8 mt-4 lg:mt-0">
            <h1 className="text-2xl font-bold uppercase tracking-tight text-[#0A0A0A] font-display">Reset Password</h1>
            <p className="text-xs text-[#6B7280] mt-1 uppercase tracking-widest font-bold">Secure identity verification.</p>
          </div>
          {success && mode === "email" ? (
            <form onSubmit={handleConfirmReset} className="space-y-5">
              <div className="rounded-lg border border-[#16835B]/20 bg-[#16835B]/5 p-4 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-[#16835B]"/>
                <p className="text-xs font-bold uppercase">Check your email</p>
                <p className="mt-1 text-[11px] text-[#667085]">If the account is eligible, a six-digit reset code has been sent. The code expires in 10 minutes.</p>
              </div>
              <label className="block"><span className="mb-1 block text-[9px] font-bold uppercase text-[#667085]">Six-digit code</span><input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={otpCode} onChange={e=>setOtpCode(e.target.value.replace(/\D/g,"").slice(0,6))} className="w-full border border-[#E4E4E4] p-3 text-center text-lg tracking-[0.4em]" placeholder="000000"/></label>
              <label className="block"><span className="mb-1 block text-[9px] font-bold uppercase text-[#667085]">New password</span><input required type="password" minLength={10} value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="w-full border border-[#E4E4E4] p-3 text-xs"/></label>
              <label className="block"><span className="mb-1 block text-[9px] font-bold uppercase text-[#667085]">Confirm new password</span><input required type="password" minLength={10} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="w-full border border-[#E4E4E4] p-3 text-xs"/></label>
              <button type="submit" disabled={loading||otpCode.length!==6||!newPassword||!confirmPassword} className="w-full btn-institutional-primary py-4">{loading?"Verifying…":"Verify code and reset password"}</button>
              <button type="button" disabled={loading} onClick={()=>{setSuccess(false);setOtpCode("");setNewPassword("");setConfirmPassword("");}} className="w-full py-2 text-xs font-bold text-[#667085]">Request another code</button>
            </form>
          ) : success ? (
            <div className="space-y-6">
              <div className="p-6 bg-[#16835B]/5 border border-[#16835B]/20 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-[#16835B] mx-auto"/>
                <p className="text-xs font-bold text-[#0A0A0A] uppercase tracking-wide">Check your email</p>
                <p className="text-[11px] text-[#6B7280] leading-relaxed">If the details matched an eligible account, Varban has sent password-reset instructions to its registered email address.</p>
              </div>
              <Link href="/login" className="w-full btn-institutional-primary py-4 flex items-center justify-center space-x-2"><ArrowLeft className="w-4 h-4"/><span>Return to Sign In</span></Link>
            </div>
          ) : <>
            <div className="grid grid-cols-2 gap-2 mb-6">
              <button type="button" onClick={() => { setMode("email"); setError(null); }} className={`rounded-lg border p-3 text-[10px] font-bold uppercase tracking-wide ${mode === "email" ? "border-[#111827] bg-[#111827] text-white" : "border-[#E4E4E4] text-[#667085]"}`}><Mail className="w-4 h-4 mx-auto mb-1"/>Email OTP</button>
              <button type="button" onClick={() => { setMode("questions"); setError(null); setSuccess(false); }} className={`rounded-lg border p-3 text-[10px] font-bold uppercase tracking-wide ${mode === "questions" ? "border-[#111827] bg-[#111827] text-white" : "border-[#E4E4E4] text-[#667085]"}`}><ShieldQuestion className="w-4 h-4 mx-auto mb-1"/>Security questions</button>
            </div>
            {error && <div role="alert" className="mb-5 p-4 bg-[#C43D3D]/5 border border-[#C43D3D]/20 text-[10px] font-bold text-[#C43D3D] flex items-start gap-3"><AlertCircle className="w-4 h-4 shrink-0"/><span>{error}</span></div>}
            {mode === "email" ? (
              <form onSubmit={handleEmailReset} className="space-y-6">
                <label className="block"><span className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280] block mb-1.5">Registered Email</span><span className="relative block"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full text-xs p-3 border border-[#E4E4E4] rounded-none focus:outline-none focus:border-[#0A0A0A] bg-white text-[#0A0A0A] pr-10" placeholder="trader@varbanmarkets.com"/><Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]"/></span></label>
                <p className="bg-[#F7F7F5] p-4 text-[10px] text-[#6B7280] leading-relaxed">A six-digit password-reset code will be sent to the registered email address. It expires after 10 minutes.</p>
                <button type="submit" disabled={loading} className="w-full btn-institutional-primary py-4 shadow-sm">{loading ? <span className="flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin"/>Sending…</span> : "Send Recovery Link"}</button>
              </form>
            ) : (
              <form onSubmit={handleQuestionRecovery} className="space-y-4">
                <label className="block"><span className="text-[9px] font-bold uppercase tracking-widest text-[#6B7280] block mb-1.5">Registered Email</span><input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full text-xs p-3 border border-[#E4E4E4] bg-white text-[#0A0A0A]" placeholder="trader@varbanmarkets.com"/></label>
                <p className="text-[10px] leading-relaxed text-[#667085]">Select the three questions you saved in Account Security and enter the answers exactly as you remember them. If the answers match a verified account, a password-reset email will be sent.</p>
                {answers.map((entry, index) => <div key={index} className="space-y-2 rounded-lg border border-[#E4E4E4] p-3">
                  <label className="block"><span className="text-[9px] font-bold uppercase tracking-widest text-[#667085] block mb-1">Question {index + 1}</span><AppSelect required value={entry.questionId} onChange={e => updateAnswer(index, "questionId", e.target.value)} className="w-full border border-[#D0D5DD] bg-white p-2.5 text-[11px] text-[#101828]"><option value="">Choose your saved question</option>{QUESTIONS.map(q => <option key={q.id} value={q.id} disabled={answers.some((a, i) => i !== index && a.questionId === q.id)}>{q.label}</option>)}</AppSelect></label>
                  <label className="block"><span className="text-[9px] font-bold uppercase tracking-widest text-[#667085] block mb-1">Answer</span><input type="password" required autoComplete="off" minLength={3} maxLength={120} value={entry.answer} onChange={e => updateAnswer(index, "answer", e.target.value)} className="w-full border border-[#D0D5DD] bg-white p-2.5 text-[11px] text-[#101828]" placeholder="Your answer"/></label>
                </div>)}
                <p className="rounded-lg border border-[#F2D6A5] bg-[#FFFAEB] p-3 text-[10px] leading-relaxed text-[#8A4B12]">For privacy, this page always shows the same confirmation. Recovery is limited to five attempts per 15 minutes for the account and source IP. A verified email address is still required.</p>
                <button type="submit" disabled={loading || !email.includes("@") || answers.some(a => !a.questionId || a.answer.trim().length < 3)} className="w-full btn-institutional-primary py-4 shadow-sm">{loading ? <span className="flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin"/>Verifying…</span> : "Verify and Send Reset Link"}</button>
              </form>
            )}
          </>}
        </div>
      </div>
    </div>
  );
}
