"use client";

import AppSelect from "@/components/ui/app-select";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { initializeFirebase } from "@/firebase";
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, signOut } from "firebase/auth";
import type { User } from "firebase/auth";
import { Check as CheckIcon, Circle as CircleIcon, Check, Eye, EyeOff, Loader2, AlertCircle, Smartphone, ChevronDown, Clock, CheckCircle2 } from "lucide-react";
import { evaluatePassword, checkWithFirebase } from "@/app/lib/password-policy";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { COUNTRIES } from "@/app/lib/countries";
import { detectLocation } from "@/app/lib/geolocation-service";
import { cn } from "@/app/lib/utils";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { authFetch } from "@/app/lib/auth-fetch";
import RegistrationTermsConsent, { CURRENT_TERMS_VERSION, REGISTRATION_LEGAL_DOCUMENTS } from "@/components/registration/RegistrationTermsConsent";

/**
 * @fileOverview Onboarding Workspace (Firebase).
 * Enhanced with 3D Institutional Globe and flexible dial-code entry.
 * Hardened JSON parsing to prevent runtime crashes.
 */

export default function RegisterClient() {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const searchParams = useSearchParams();
  const { auth, db } = initializeFirebase();
  const requestedDestination = () => {
    const next = searchParams.get("next");
    if (!next || !next.startsWith("/client/") || next.startsWith("//") || next.includes("\\")) return "/client/dashboard";
    try {
      const destination = new URL(next, window.location.origin);
      return destination.origin === window.location.origin ? `${destination.pathname}${destination.search}${destination.hash}` : "/client/dashboard";
    } catch { return "/client/dashboard"; }
  };
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  // OTP Verification States
  const [showOtpStep, setShowOtpStep] = useState(false);
  const [showEmailStep, setShowEmailStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [phoneOtpRequired, setPhoneOtpRequired] = useState(false);
  const [policyLoading, setPolicyLoading] = useState(true);
  const [policyError, setPolicyError] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [signupAttempted, setSignupAttempted] = useState(false);
  const [accountType, setAccountType] = useState<"personal" | "corporate">("personal");
  const [companyName, setCompanyName] = useState("");
  const [showManualForm, setShowManualForm] = useState(false);

  const [formData, setFormData] = useState({
    firstName: "", 
    lastName: "",
    email: "",
    country: "United Kingdom",
    dialCode: "+44",
    phone: "",
    password: "",
    confirmPassword: "",
    partnerCode: searchParams.get('ref') || "",
    isNotUSCitizen: false
  });

  useEffect(() => {
    const performGeoLookup = async () => {
      const geo = await detectLocation();
      if (geo && geo.country_name) {
        const countryData = COUNTRIES.find(c => c.name === geo.country_name);
        setFormData(prev => ({ 
          ...prev, 
          country: geo.country_name,
          dialCode: countryData?.dial_code || "+44"
        }));
      }
    };
    performGeoLookup();
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/public/registration-policy", { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Unable to load registration policy.");
        const data = await response.json().catch(() => ({}));
        if (active) setPhoneOtpRequired(data.phoneOtpRequired === true);
      })
      .catch(error => { 
        if (active) setPolicyError(error instanceof Error ? error.message : "Could not load registration requirements."); 
      })
      .finally(() => { 
        if (active) setPolicyLoading(false); 
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let timer: any;
    if (resendTimer > 0) {
      timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendTimer]);

  const passwordPolicy = evaluatePassword(formData.password);
  const isPasswordValid = passwordPolicy.valid;
  const passwordsMatch = formData.password === formData.confirmPassword && formData.confirmPassword.length > 0;
  
  const canSubmit = !policyLoading && !policyError && termsAccepted && isPasswordValid && passwordsMatch && formData.isNotUSCitizen && !loading && !googleLoading && formData.firstName && formData.lastName && formData.email && formData.phone && (accountType === "personal" || companyName.trim().length > 1);

  const handleSendOtp = async (userObj: any) => {
    setOtpLoading(true);
    setError(null);
    const fullPhone = "+" + formData.dialCode.replace(/\D/g, "") + formData.phone.replace(/\D/g, "");

    try {
      const resp = await authFetch(userObj, '/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: fullPhone })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Verification failed.");
      setResendTimer(60);
    } catch (err: any) {
      setError(err.message || 'Verification token transmission failed.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSendEmailVerification = async (userObj: any) => {
    if (!userObj) throw new Error("Your registration session has expired. Please sign in to request another verification email.");
    const response = await authFetch(userObj, "/api/auth/email-verification/resend", { method: "POST" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Verification email could not be sent.");
    setResendTimer(60);
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpLoading || !auth.currentUser) return;
    setOtpLoading(true);
    setError(null);
    const fullPhone = "+" + formData.dialCode.replace(/\D/g, "") + formData.phone.replace(/\D/g, "");

    try {
      const resp = await authFetch(auth.currentUser, '/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: fullPhone, code: otpCode })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Invalid code.");

      const identityResponse = await authFetch(auth.currentUser, "/api/account/identity", {
        method: "POST",
        body: JSON.stringify({ referralCode: formData.partnerCode })
      });
      const identityData = await identityResponse.json().catch(() => ({}));
      if (!identityResponse.ok) throw new Error(identityData.error || "Account identity setup failed.");
      
      setShowEmailStep(true);
      setShowOtpStep(false);
      await handleSendEmailVerification(auth.currentUser);
    } catch (err: any) {
      setError(err.message || 'The verification code is invalid or has expired.');
    } finally {
      setOtpLoading(false);
    }
  };

  const recordTermsAcceptance = async (userObj: any) => {
    if (!termsAccepted) throw new Error("Please accept the legal agreement before registering.");
    const response = await authFetch(userObj, "/api/account/terms/accept", {
      method: "POST",
      body: JSON.stringify({ accepted: true, termsVersion: CURRENT_TERMS_VERSION }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) throw new Error(result.error || "Your legal acceptance could not be recorded.");
  };

  const handleGoogleRegister = async () => {
    setError(null);
    setSignupAttempted(true);
    if (!termsAccepted) { setError("Please tick the legal agreement box below before continuing with Google."); return; }
    if (!formData.isNotUSCitizen) { setError("Please confirm the jurisdiction eligibility declaration before continuing."); return; }
    if (policyLoading || policyError) { setError(policyError || "Registration requirements are still loading."); return; }
    if (phoneOtpRequired) { setError("Phone OTP is required by the platform. Please use email registration so your phone number can be verified."); return; }
    setGoogleLoading(true);
    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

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
            country: formData.country || "Global",
            accountType,
            ...(accountType === "corporate" ? { companyName: companyName.trim() } : {}),
            createdAt: new Date().toISOString()
          },
          status: {
            verificationStatus: "Not Verified",
            role: "Trader",
            createdAt: new Date().toISOString()
          },
          referral: {
            referredBy: formData.partnerCode || null
          },
          preferences: {
            language: "ENGLISH",
            timezone: "UTC+0",
            mfaEnabled: false
          },
          legalAcceptance: {
            accepted: true,
            version: CURRENT_TERMS_VERSION,
            documentsAccepted: [...REGISTRATION_LEGAL_DOCUMENTS],
            clientAcceptedAt: new Date().toISOString()
          }
        });
      }

      await recordTermsAcceptance(user);
      if (!user.emailVerified) {
        setFormData((previous) => ({ ...previous, email: user.email || previous.email }));
        setShowEmailStep(true);
        await handleSendEmailVerification(user);
        setGoogleLoading(false);
        return;
      }
      const identityResponse = await authFetch(user, "/api/account/identity", {
        method: "POST",
        body: JSON.stringify({ referralCode: docSnap.exists() ? "" : formData.partnerCode })
      });
      
      setSuccess(true);
      setTimeout(() => router.push(requestedDestination()), 1500);
    } catch (err: any) {
      setError(err.message || "Google Handshake Failed.");
      setGoogleLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupAttempted(true);
    setError(null);

    if (!termsAccepted) {
      setError("Please tick the legal agreement box below before creating your account.");
      return;
    }

    if (!formData.isNotUSCitizen) {
      setError("Please confirm the jurisdiction eligibility declaration before creating your account.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Validation Error: Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const policyCheck = await checkWithFirebase(auth, formData.password);
      if (!policyCheck.ok) {
        setError(policyCheck.message || "Your password does not meet requirements.");
        setLoading(false);
        return;
      }

      let user: User;
      try {
        ({ user } = await createUserWithEmailAndPassword(auth, formData.email.trim(), formData.password));
      } catch (createError: any) {
        if (createError?.code !== "auth/email-already-in-use") throw createError;

        // A previous attempt may have created the Firebase identity but failed
        // while saving the profile or sending verification. Resume only when
        // the supplied password proves ownership and the email is still unverified.
        const existingCredential = await signInWithEmailAndPassword(auth, formData.email.trim(), formData.password);
        if (existingCredential.user.emailVerified) {
          await signOut(auth).catch(() => undefined);
          throw new Error("An account with this email already exists. Please sign in instead.");
        }
        user = existingCredential.user;
      }

      const profileRef = doc(db, "users", user.uid);
      const existingProfile = await getDoc(profileRef);
      const fullPhone = "+" + formData.dialCode.replace(/\D/g, "") + formData.phone.replace(/\D/g, "");

      if (!existingProfile.exists()) {
        await setDoc(profileRef, {
        balance: 0,
        equity: 0,
        currency: "USD",
        profile: {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          fullName: `${formData.firstName.trim()} ${formData.lastName.trim()}`,
          email: formData.email.trim(),
          phone: fullPhone,
          country: formData.country,
          accountType,
          ...(accountType === "corporate" ? { companyName: companyName.trim() } : {}),
          createdAt: new Date().toISOString()
        },
        status: {
          verificationStatus: "Not Verified",
          role: "Trader",
          createdAt: new Date().toISOString(),
          phoneVerified: false
        },
        referral: {
          referredBy: formData.partnerCode.trim() || null
        },
        preferences: {
          language: "ENGLISH",
          timezone: "UTC+0",
          mfaEnabled: false
        },
        legalAcceptance: {
          accepted: true,
          version: CURRENT_TERMS_VERSION,
          documentsAccepted: [...REGISTRATION_LEGAL_DOCUMENTS],
          clientAcceptedAt: new Date().toISOString()
        }
        });
      }
      await recordTermsAcceptance(user);
      
      void authFetch(user, "/api/account/identity", { method: "POST", body: JSON.stringify({ referralCode: formData.partnerCode }) }).catch(err => console.error("Account identity provisioning:", err));
      
      if (phoneOtpRequired) {
        await handleSendOtp(user);
        setShowOtpStep(true);
      } else {
        setShowEmailStep(true);
        await handleSendEmailVerification(user);
      }
    } catch (err: any) {
      let msg = err?.message || "Registration failed.";
      if (err?.code === 'auth/email-already-in-use') {
        msg = "An account with this email already exists.";
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-full w-full min-w-0 flex-col overflow-x-clip bg-[#F7F7F5]">
      {success && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-[#F7F7F5]/90 backdrop-blur-md animate-in fade-in duration-500">
          <div className="bg-white border border-[#E4E4E4] w-full max-w-md shadow-2xl p-10 md:p-12 text-center space-y-6 animate-in zoom-in-95 duration-300 rounded-2xl border-b-4 border-b-[#0055FF]">
            <div className="flex justify-center">
              <Loader2 className="w-12 h-12 text-[#0055FF] animate-spin stroke-[2px]" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold uppercase tracking-tight text-[#0A0A0A] font-display">{m(locale, "registerPreparing")}</h2>
              <p className="text-[10px] text-[#6B7280] leading-relaxed uppercase tracking-[0.2em] font-bold">
                We're setting up your workspace. This will only take a moment.
              </p>
            </div>
          </div>
        </div>
      )}

      <main className="flex w-full min-w-0 flex-none flex-col items-center justify-start px-3 py-5 sm:px-4 sm:py-8 lg:justify-center">
        <div className={cn(
          "w-full min-w-0 space-y-5 transition-all duration-500 animate-in fade-in slide-in-from-bottom-2 sm:space-y-6",
          showOtpStep ? "max-w-[480px]" : "max-w-2xl"
        )}>
          <div className="space-y-1 text-center">
            
            <h1 className="text-2xl font-bold tracking-tight text-[#122B49] sm:text-[28px]">
              {showOtpStep ? "Verify your phone" : showEmailStep ? "Verify your email" : "Create your account"}
            </h1>
            <p className="mx-auto max-w-md text-sm leading-6 text-[#64748B]">
              {showOtpStep ? "Confirm your phone number to continue." : showEmailStep ? "Verify your email address to activate account access." : "Set up your trading profile in a few simple steps."}
            </p>
          </div>

          {/* Registration is intentionally form-only: no promotional artwork panel. */}
          <div>
            <div className="relative w-full min-w-0 rounded-2xl border border-[#E5EAF0] bg-white p-4 shadow-[0_18px_55px_rgba(15,35,60,0.06)] space-y-5 sm:p-7 sm:space-y-6">
              <div className="mb-1 flex justify-end">
                <Link href="/login" className="text-xs font-semibold text-[#1D5D91] hover:underline">Already registered? Sign in</Link>
              </div>
              {policyError && !error && (
                <div role="alert" className="p-3 border border-[#C43D3D]/20 bg-[#C43D3D]/5 text-xs text-[#C43D3D]">{policyError} Registration is paused until the requirements can be checked.</div>
              )}
              {error && (
                <div className="p-4 bg-[#C43D3D]/5 border border-[#C43D3D]/20 text-[11px] font-bold text-[#C43D3D] uppercase text-left flex items-start gap-3 animate-in fade-in duration-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              {!showOtpStep && !showEmailStep && (
                <section aria-label="Account type" className="space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#122B49]">Choose account type</h2>
                    <p className="mt-1 text-xs text-[#64748B]">Select how you will use the trading platform.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => setAccountType("personal")} aria-pressed={accountType === "personal"} className={cn("min-h-14 rounded-lg border px-3 py-3 text-left transition-colors", accountType === "personal" ? "border-[#173F6B] bg-[#F1F6FB] text-[#122B49]" : "border-[#D9E0E8] bg-white text-[#64748B]")}>
                      <span className="block text-sm font-semibold">Personal</span><span className="mt-0.5 block text-[11px]">Individual trader</span>
                    </button>
                    <button type="button" onClick={() => setAccountType("corporate")} aria-pressed={accountType === "corporate"} className={cn("min-h-14 rounded-lg border px-3 py-3 text-left transition-colors", accountType === "corporate" ? "border-[#173F6B] bg-[#F1F6FB] text-[#122B49]" : "border-[#D9E0E8] bg-white text-[#64748B]")}>
                      <span className="block text-sm font-semibold">Corporate</span><span className="mt-0.5 block text-[11px]">Company or institution</span>
                    </button>
                  </div>
                </section>
              )}

              {!showOtpStep && !showEmailStep && (
                <div className="space-y-3">
                  <label className="flex items-start gap-3 rounded-lg border border-[#E5EAF0] bg-[#F8FAFC] p-3 text-xs leading-5 text-[#475467]">
                    <input type="checkbox" checked={formData.isNotUSCitizen} onChange={event => setFormData(previous => ({ ...previous, isNotUSCitizen: event.target.checked }))} className="mt-1 h-4 w-4 shrink-0 accent-[#0055FF]" />
                    <span>I confirm I am not a resident of the US or other restricted jurisdictions.</span>
                  </label>
                  <RegistrationTermsConsent onChange={setTermsAccepted} showReminder={signupAttempted && !termsAccepted} />
                  {signupAttempted && !formData.isNotUSCitizen && <p id="jurisdiction-consent-hint" role="alert" className="text-[11px] text-[#A15C00]">Confirm the jurisdiction declaration only if it is accurate for you.</p>}
                </div>
              )}

              {!showOtpStep && !showEmailStep && !showManualForm ? (
                <section aria-label="Registration methods" className="flex w-full min-w-0 flex-col gap-4 py-3 sm:gap-5">
                  <button type="button" onClick={handleGoogleRegister} disabled={googleLoading || policyLoading || !!policyError} className="flex min-h-12 w-full shrink-0 items-center justify-center gap-3 rounded-lg border border-[#D9E0E8] bg-white px-4 py-3 text-sm font-semibold text-[#26384D] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60">
                    {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                      <>
                        <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                        </svg>
                        <span>Continue with Google</span>
                      </>
                    )}
                  </button>
                  <button type="button" onClick={() => setShowManualForm(true)} className="flex min-h-12 w-full shrink-0 items-center justify-center rounded-lg bg-[#173F6B] px-4 py-3 text-sm font-semibold text-white hover:bg-[#102D50]">
                    Register with email
                  </button>
                  <p className="text-center text-xs text-[#64748B]">Choose an option to continue. Email registration lets you enter your details manually.</p>
                </section>
              ) : !showOtpStep && !showEmailStep ? (
                <>
                  <button type="button" onClick={() => setShowManualForm(false)} className="text-xs font-semibold text-[#1D5D91] hover:underline">← Back to registration options</button>
                  <form onSubmit={handleRegister} className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                      {/* Column 1: Personal Details */}
                      <div className="space-y-4">
                        {accountType === "corporate" && (
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">Company or institution name</label>
                            <input type="text" required value={companyName} onChange={event => setCompanyName(event.target.value)} autoComplete="organization" placeholder="Registered organisation name" className="min-h-12 w-full rounded-lg border border-[#D9E0E8] bg-[#F8FAFC] px-3.5 py-3 text-sm text-[#122B49] outline-none focus:border-[#1D5D91] focus:bg-white" />
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider block">{t("auth.firstName")}</label>
                            <input
                              type="text"
                              required
                              value={formData.firstName}
                              onChange={(e) => setFormData({...formData, firstName: e.target.value})}
                              className="min-h-12 w-full rounded-lg border border-[#D9E0E8] bg-[#F8FAFC] px-3.5 py-3 text-sm text-[#122B49] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#1D5D91] focus:bg-white"
                              placeholder="John"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider block">{t("auth.lastName")}</label>
                            <input
                              type="text"
                              required
                              value={formData.lastName}
                              onChange={(e) => setFormData({...formData, lastName: e.target.value})}
                              className="w-full p-3 bg-[#F7F7F5] border border-[#E4E4E4] text-sm outline-none focus:border-[#0A0A0A] transition-all rounded-xl"
                              placeholder="Doe"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider block">{t("auth.email")}</label>
                          <input
                            type="email"
                            required
                            value={formData.email}
                            onChange={(e) => setFormData({...formData, email: e.target.value})}
                            className="w-full p-3 bg-[#F7F7F5] border border-[#E4E4E4] text-sm outline-none focus:border-[#0A0A0A] transition-all rounded-xl"
                            placeholder="trader@domain.com"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider block">{m(locale, "phoneNumber")}</label>
                          <div className="flex gap-2">
                            <div className="relative w-32 shrink-0">
                              <AppSelect
                                aria-label="Country calling code"
                                value={formData.dialCode}
                                onChange={(e) => setFormData({...formData, dialCode: e.target.value})}
                                className="w-full h-full min-h-12 px-2.5 bg-white border border-[#E4E4E4] text-sm outline-none rounded-xl"
                              >
                                {COUNTRIES.map(c => <option key={c.code} value={c.dial_code}>{c.flag} {c.dial_code} · {c.name}</option>)}
                              </AppSelect>
                            </div>
                            <input
                              id="phone-input"
                              type="tel"
                              required
                              value={formData.phone}
                              onChange={(e) => setFormData({...formData, phone: e.target.value.replace(/\D/g, '')})}
                              className="min-h-12 flex-grow rounded-lg border border-[#D9E0E8] bg-[#F8FAFC] px-3.5 py-3 text-sm text-[#122B49] outline-none transition-colors focus:border-[#1D5D91] focus:bg-white"
                              placeholder="700000000"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Column 2: Security & Region */}
                      <div className="space-y-6">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider block">{m(locale, "country")}</label>
                          <div className="relative group">
                            <AppSelect 
                              value={formData.country}
                              onChange={(e) => setFormData({...formData, country: e.target.value})}
                              className="min-h-12 w-full rounded-lg border border-[#D9E0E8] bg-[#F8FAFC] px-3.5 py-3 text-sm text-[#122B49] outline-none transition-colors focus:border-[#1D5D91] focus:bg-white"
                            >
                              {COUNTRIES.map(c => <option key={c.code} value={c.name}>{c.name}</option>)}
                            </AppSelect>
                            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280] pointer-events-none" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider block">{m(locale, "createPassword")}</label>
                          <div className="relative">
                            <input
                              type={showPassword ? "text" : "password"}
                              value={formData.password}
                              autoComplete="new-password"
                              onChange={(e) => setFormData({...formData, password: e.target.value})}
                              className="min-h-12 w-full rounded-lg border border-[#D9E0E8] bg-[#F8FAFC] px-3.5 py-3 pr-12 text-sm text-[#122B49] outline-none transition-colors focus:border-[#1D5D91] focus:bg-white"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              aria-label={showPassword ? "Hide password" : "Show password"}
                              title={showPassword ? "Hide password" : "Show password"}
                              className="absolute right-1 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#344054] hover:bg-[#E4E4E4] focus-visible:outline-2 focus-visible:outline-[#0055FF]"
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider block">{m(locale, "confirmPassword")}</label>
                          <div className="relative">
                            <input
                              type={showConfirmPassword ? "text" : "password"}
                              value={formData.confirmPassword}
                              onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
                              className={cn(
                                "w-full p-3 pr-12 bg-white border text-sm outline-none transition-all rounded-xl",
                                formData.confirmPassword && !passwordsMatch ? "border-[#C43D3D] bg-[#C43D3D]/5" : "border-[#E4E4E4] focus:border-[#0A0A0A]"
                              )}
                              autoComplete="new-password"
                              required
                            />
                            <button
                              type="button"
                              aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
                              title={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
                              onClick={() => setShowConfirmPassword(value => !value)}
                              className="absolute right-1 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#344054] hover:bg-[#E4E4E4] focus-visible:outline-2 focus-visible:outline-[#0055FF]"
                            >
                              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center border-t border-[#F7F7F5] pt-5">
                      <div className="md:col-span-7">
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                          {passwordPolicy.checks.map((c) => (
                            <li key={c.id} className={cn("flex items-center gap-2 text-[10px] font-bold uppercase tracking-tight", c.met ? "text-[#16835B]" : "text-[#6B7280]")}>
                              {c.met ? <CheckIcon className="w-3.5 h-3.5" /> : <CircleIcon className="w-2.5 h-2.5 opacity-30" />}
                              <span>{c.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                    </div>

                    <div className="pt-4">
                      <button
                        type="submit"
                        disabled={loading || policyLoading || !!policyError}
                        className={cn(
                          "flex min-h-12 w-full items-center justify-center rounded-lg bg-[#173F6B] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#102D50] disabled:cursor-not-allowed disabled:opacity-60",
                          canSubmit ? "bg-[#0A0A0A] text-white hover:bg-[#0055FF]" : "bg-[#0A0A0A] text-white hover:bg-[#0055FF]"
                        )}
                      >
                        {loading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "Create account"}
                      </button>
                    </div>
                  </form>

                  <div className="flex items-center gap-4 max-w-sm mx-auto">
                    <div className="flex-grow h-px bg-[#E4E4E4]"></div>
                    <span className="text-[9px] font-bold text-[#6B7280] uppercase">OR</span>
                    <div className="flex-grow h-px bg-[#E4E4E4]"></div>
                  </div>

                </>
              ) : showOtpStep ? (
                <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300 max-w-sm mx-auto">
                  <div className="p-6 bg-[#0055FF]/5 border border-[#0055FF]/20 text-center space-y-4 rounded-2xl">
                    <Smartphone className="w-10 h-10 text-[#0055FF] mx-auto" />
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold uppercase text-[#0A0A0A]">{m(locale, "verificationRequired")}</h3>
                      <p className="text-[10px] text-[#6B7280] font-bold uppercase">Token transmitted to {formData.dialCode} {formData.phone}</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase text-[#6B7280] tracking-widest">Enter 6-Digit Code</label>
                      <input 
                        type="text"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="w-full p-4 border-2 border-[#0A0A0A] text-2xl font-mono font-bold tracking-[0.5em] text-center outline-none bg-[#F7F7F5] rounded-xl"
                        placeholder="000000"
                      />
                    </div>

                    <button 
                      onClick={handleVerifyOtp}
                      disabled={otpCode.length < 6 || otpLoading}
                      className="w-full btn-institutional-primary py-4 flex items-center justify-center gap-2 rounded-xl"
                    >
                      {otpLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      <span>{m(locale, "confirmToken")}</span>
                    </button>

                    <div className="flex justify-between items-center px-1">
                      <span className="text-[9px] font-bold uppercase text-[#6B7280] flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Expires in 10m
                      </span>
                      <button 
                        disabled={resendTimer > 0 || otpLoading}
                        onClick={() => handleSendOtp(auth.currentUser)}
                        className="text-[9px] font-bold uppercase text-[#0055FF] hover:underline disabled:text-[#6B7280]"
                      >
                        {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend SMS"}
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-[#F7F7F5] border border-[#E4E4E4] rounded-xl">
                    <p className="text-[10px] text-[#6B7280] leading-relaxed uppercase font-bold text-center">
                      SMS verification is required to activate the institutional settlement engine.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-md space-y-6 py-4 text-center animate-in fade-in slide-in-from-right-4 duration-300">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#0055FF]/20 bg-[#0055FF]/5">
                    <CheckCircle2 className="h-8 w-8 text-[#0055FF]" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-bold uppercase tracking-tight text-[#0A0A0A]">Check your inbox</h3>
                    <p className="text-sm leading-relaxed text-[#6B7280]">We sent a verification link to <strong className="text-[#0A0A0A]">{formData.email}</strong>. Open the email and follow the link to verify your address before signing in.</p>
                  </div>
                  <div className="rounded-xl border border-[#E4E4E4] bg-[#F7F7F5] p-4 text-left">
                    <p className="text-xs font-semibold text-[#0A0A0A]">Next steps</p>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-[#6B7280]">
                      <li>Open the verification email.</li>
                      <li>Select Verify Email Address.</li>
                      <li>Return here and sign in to continue.</li>
                    </ol>
                  </div>
                  {error && <p role="alert" className="text-sm text-[#C43D3D]">{error}</p>}
                  <button type="button" onClick={() => handleSendEmailVerification(auth.currentUser).then(() => setError(null)).catch((err) => setError(err?.message || "Unable to resend the verification email."))} disabled={resendTimer > 0 || !auth.currentUser} className="w-full rounded-xl border border-[#E4E4E4] bg-white px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#0A0A0A] hover:border-[#0055FF] disabled:cursor-not-allowed disabled:opacity-50">
                    {resendTimer > 0 ? "Resend available in " + resendTimer + "s" : "Resend verification email"}
                  </button>
                  <Link href="/login" className="inline-flex min-h-11 items-center justify-center text-xs font-bold uppercase tracking-wider text-[#0055FF] underline underline-offset-4">Continue to sign in</Link>
                </div>
              )}
            </div>
          </div>

          <div className="text-center">
            <Link href={"/login?next=" + encodeURIComponent(requestedDestination())} className="text-[10px] font-bold text-[#6B7280] uppercase tracking-widest hover:text-[#0A0A0A] underline decoration-2 underline-offset-4">
              Already have an account? Sign in
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
