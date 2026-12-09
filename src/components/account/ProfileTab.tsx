'use client';

import AppSelect from "@/components/ui/app-select";

/**
 * @fileOverview Profile Management Tab.
 * Collects required profile data and stores the customer's official payment phone number.
 */

import React, { useState, useEffect } from 'react';
import { User, Loader2, Info, MapPin, Briefcase, Globe, Smartphone } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { COUNTRIES } from '@/app/lib/countries';
import { cn } from '@/app/lib/utils';
import { useUser } from '@/lib/supabase/use-user';
import { getProfileGaps, ageFromDate, isValidPhone, MIN_AGE_YEARS, ProfileGap } from '@/app/lib/profile-completion';
import StatusDialog, { DialogStatus } from '@/components/shared/StatusDialog';
import ProfileImageManager from '@/components/account/ProfileImageManager';
import { authFetch } from '@/app/lib/auth-fetch';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';

const todayMinusYears = (years: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

interface ProfileTabProps {
  showGateBanner?: boolean;
  onCompleted?: () => void;
}

export default function ProfileTab({ showGateBanner = false, onCompleted }: ProfileTabProps = {}) {
  const { user } = useUser();
  const { locale } = useTranslation();
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });

  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [storedGaps, setStoredGaps] = useState<ProfileGap[]>([]);


  const [dialog, setDialog] = useState<{ status: DialogStatus; title: string; message: string }>({
    status: null,
    title: '',
    message: ''
  });

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    dateOfBirth: "",
    country: "",
    dialCode: "+44",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    zipCode: "",
    accountPurpose: "",
    originFunds: "",
    netWorth: "",
    annualIncome: "",
    tradeForecast: "",
    education: "",
    employmentStatus: "",
    sourceWealth: ""
  });

  useEffect(() => {
    async function loadProfile() {
      if (!user?.uid) { setLoading(false); return; }
      try {
        const response = await authFetch(user, "/api/account/profile", { cache: "no-store" });
        const data: any = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Account profile could not be loaded.");
        setProfileData(data);
        setStoredGaps(getProfileGaps(data));

        if (data) {
          const p = data?.profile ?? {};
          const inv = data?.investor ?? {};
          const rawPhone: string = typeof p?.phone === 'string' ? p.phone : "";
          const phoneParts = rawPhone.split(' ');

          setForm({
            firstName: p?.firstName || "",
            lastName: p?.lastName || "",
            phone: phoneParts.length > 1 ? phoneParts.slice(1).join(' ') : rawPhone,
            dateOfBirth: typeof p?.dateOfBirth === 'string' ? p.dateOfBirth : "",
            country: p?.country || "",
            dialCode: phoneParts.length > 1 ? phoneParts[0] : "+44",
            addressLine1: p?.addressLine1 || "",
            addressLine2: p?.addressLine2 || "",
            city: p?.city || "",
            state: p?.state || "",
            zipCode: p?.zipCode || "",
            accountPurpose: inv?.accountPurpose || "",
            originFunds: inv?.originFunds || "",
            netWorth: inv?.netWorth || "",
            annualIncome: inv?.annualIncome || "",
            tradeForecast: inv?.tradeForecast || "",
            education: inv?.education || "",
            employmentStatus: inv?.employmentStatus || "",
            sourceWealth: inv?.sourceWealth || ""
          });
        }
      } catch (err: unknown) {
        setDialog({
          status: 'error',
          title: c(locale, 'profileSaveFailedTitle'),
          message: err instanceof Error ? err.message : 'Account profile could not be loaded. Please retry.',
        });
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [user?.uid]);

  const cleanPhone = `${form.dialCode} ${form.phone}`.trim();

  const formDoc = {
    profile: {
      firstName: form.firstName, lastName: form.lastName, dateOfBirth: form.dateOfBirth,
      phone: cleanPhone, country: form.country, addressLine1: form.addressLine1,
      city: form.city, zipCode: form.zipCode,
    },
    investor: {
      accountPurpose: form.accountPurpose, employmentStatus: form.employmentStatus,
      sourceWealth: form.sourceWealth, annualIncome: form.annualIncome,
      netWorth: form.netWorth, originFunds: form.originFunds,
    },
  };

  const formGaps = getProfileGaps(formDoc);
  const gapKeys = new Set(formGaps.map(g => g.key));
  const dobAge = ageFromDate(form.dateOfBirth);

  const fieldError = (key: string): string | null => {
    if (!submitted || !gapKeys.has(key)) return null;
    if (key === 'dateOfBirth') {
      if (dobAge === null) return c(locale, 'dobInvalid');
      return c(locale, 'ageRequired');
    }
    if (key === 'phone') return isValidPhone(cleanPhone) ? null : c(locale, 'phoneInvalid');
    return c(locale, 'fieldRequired');
  };

  const gapLabel = (key: string) => {
    const mapped: Record<string, string> = {
      phone: "phoneVerification",
      country: "countryResidence",
      addressLine1: "streetAddress",
      zipCode: "postalCode",
      dateOfBirth: "dateOfBirthGap",
    };
    return c(locale, mapped[key] || key);
  };

  const errText = (key: string) => {
    const msg = fieldError(key);
    return msg ? <p role="alert" className="text-[9px] font-bold uppercase text-[#C43D3D] mt-1">{msg}</p> : null;
  };

  const errBorder = (key: string) => (fieldError(key) ? ' !border-[#C43D3D]' : '');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || isSaving) return;
    setSubmitted(true);
    if (formGaps.length > 0) return;
    setIsSaving(true);

    try {
      const fullName = `${form.firstName.trim()} ${form.lastName.trim()}`.trim();
      const nowIso = new Date().toISOString();

      const response = await authFetch(user, "/api/account/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        profile: {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          fullName,
          dateOfBirth: form.dateOfBirth,
          phone: cleanPhone,
          country: form.country,
          addressLine1: form.addressLine1.trim(),
          addressLine2: form.addressLine2.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          zipCode: form.zipCode.trim(),
          profileCompleted: true,
          completedAt: nowIso
        },
        investor: {
          accountPurpose: form.accountPurpose,
          originFunds: form.originFunds,
          netWorth: form.netWorth,
          annualIncome: form.annualIncome,
          tradeForecast: form.tradeForecast,
          education: form.education,
          employmentStatus: form.employmentStatus,
          sourceWealth: form.sourceWealth
        }
      }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Your profile could not be saved.");
      setProfileData(result);

      if (onCompleted) {
        onCompleted();
      } else {
        setDialog({
          status: 'success',
          title: c(locale, 'profileSavedTitle'),
          message: c(locale, 'profileSavedMessage')
        });
      }
    } catch (err: any) {
      setDialog({
        status: 'error',
        title: c(locale, 'profileSaveFailedTitle'),
        message: c(locale, 'profileSaveFailedMessage')
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) return (
    <div className="p-20 text-center flex flex-col items-center justify-center space-y-4">
      <Loader2 className="w-8 h-8 text-[#35B83A] animate-spin" />
      <span className="text-[10px] font-bold text-[#788596] uppercase tracking-widest">{c(locale, "syncIdentity")}</span>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto pb-20">
      <StatusDialog
        status={dialog.status}
        title={dialog.title}
        message={dialog.message}
        onClose={() => setDialog({ ...dialog, status: null })}
      />

      <div className="mb-6"><ProfileImageManager profile={profileData} onChange={setProfileData} /></div>

      {(showGateBanner || (submitted && formGaps.length > 0)) && (
        <div className="mb-6 flex items-start gap-3 p-4 bg-[#C43D3D]/5 border border-[#C43D3D]/20" role="status">
          <Info className="w-4 h-4 text-[#C43D3D] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase text-[#C43D3D] tracking-widest">
              Regulatory compliance required
            </p>
            <p className="text-[9px] text-[#C43D3D] uppercase font-bold leading-relaxed">
              {c(locale, "remainingGaps")}: {(submitted ? formGaps : storedGaps).map(g => g.label).join(', ')}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          <form onSubmit={handleSave} noValidate className="space-y-6">

            {/* 1. PERSONAL INFORMATION */}
            <Card className="p-8 bg-white border-[#DDE8DF] shadow-sm space-y-8">
              <div className="flex items-center gap-3 border-b border-[#F0F8F2] pb-4">
                <User className="w-5 h-5 text-[#35B83A]" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#172B45]">{c(locale, "personalInfo")}</h3>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-[#788596]">Email address</label>
                <input type="email" value={user?.email || ""} readOnly aria-readonly="true" className="w-full cursor-not-allowed rounded-xl border border-[#DDE8DF] bg-[#F3F4F6] p-3 text-xs font-semibold text-[#788596]" />
                <p className="text-[10px] text-[#788596]">Your sign-in email is managed by your verified authentication account.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "firstName")}</label>
                  <input value={form.firstName} onChange={e => setForm({...form, firstName: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold uppercase outline-none focus:border-[#172B45] bg-[#F0F8F2]${errBorder('firstName')}`} />
                  {errText('firstName')}
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "lastName")}</label>
                  <input value={form.lastName} onChange={e => setForm({...form, lastName: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold uppercase outline-none focus:border-[#172B45] bg-[#F0F8F2]${errBorder('lastName')}`} />
                  {errText('lastName')}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "dateOfBirth", { age: MIN_AGE_YEARS })}</label>
                <input type="date" value={form.dateOfBirth} max={todayMinusYears(MIN_AGE_YEARS)} onChange={e => setForm({...form, dateOfBirth: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold outline-none focus:border-[#172B45] bg-[#F0F8F2]${errBorder('dateOfBirth')}`} />
                {errText('dateOfBirth')}
              </div>

              {/* OFFICIAL PHONE NUMBER */}
              <div className="space-y-4 pt-4 border-t border-[#F0F8F2]">
                <div className="space-y-2">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "phoneVerification")}</label>
                  <div className="flex w-full min-w-0 flex-col sm:flex-row gap-2">
                    <AppSelect value={form.dialCode} onChange={e => setForm({...form, dialCode: e.target.value})} className="w-full sm:w-[128px] shrink-0 p-3 border border-[#DDE8DF] text-xs bg-[#F0F8F2] outline-none rounded-xl">
                      {COUNTRIES.map(country => <option key={country.code} value={country.dial_code}>{country.flag} {country.dial_code}</option>)}
                    </AppSelect>
                    <input type="tel" autoComplete="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className={`w-full min-w-0 flex-1 p-3 border border-[#DDE8DF] text-xs font-mono outline-none focus:border-[#35B83A] bg-white rounded-xl${errBorder('phone')}`} placeholder={c(locale, "phoneNumberPlaceholder")} />
                  </div>
                  <p className="text-[10px] leading-relaxed text-[#788596]">This number is saved as your official account phone number and is used as the default destination for M-Pesa payment prompts and withdrawals. Enter the mobile number registered with M-Pesa.</p>
                  {errText('phone')}
                </div>
              </div>
            </Card>

            {/* 2. ADDRESS INFORMATION */}
            <Card className="p-8 bg-white border-[#DDE8DF] shadow-sm space-y-8">
              <div className="flex items-center gap-3 border-b border-[#F0F8F2] pb-4">
                <MapPin className="w-5 h-5 text-[#35B83A]" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#172B45]">{c(locale, "addressInfo")}</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "streetAddress")}</label>
                  <input value={form.addressLine1} onChange={e => setForm({...form, addressLine1: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold bg-[#F0F8F2] outline-none focus:border-[#172B45] rounded-xl${errBorder('addressLine1')}`} />
                  {errText('addressLine1')}
                </div>
                <div className="md:col-span-2 space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">Address line 2 (optional)</label>
                  <input value={form.addressLine2} onChange={e => setForm({...form, addressLine2: e.target.value})} className="w-full rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-3 text-xs font-bold outline-none focus:border-[#172B45]" placeholder="Apartment, building, area" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "city")}</label>
                  <input value={form.city} onChange={e => setForm({...form, city: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold bg-[#F0F8F2] outline-none focus:border-[#172B45] rounded-xl${errBorder('city')}`} />
                  {errText('city')}
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">State / County (optional)</label>
                  <input value={form.state} onChange={e => setForm({...form, state: e.target.value})} className="w-full rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-3 text-xs font-bold outline-none focus:border-[#172B45]" />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "postalCode")}</label>
                  <input value={form.zipCode} onChange={e => setForm({...form, zipCode: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-mono font-bold bg-[#F0F8F2] outline-none focus:border-[#172B45] rounded-xl${errBorder('zipCode')}`} />
                  {errText('zipCode')}
                </div>
                <div className="col-span-full space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "countryResidence")}</label>
                  <AppSelect value={form.country} onChange={e => setForm({...form, country: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold uppercase bg-white outline-none rounded-xl${errBorder('country')}`}>
                    <option value="" disabled>{c(locale, "selectOption")}</option>
                    {COUNTRIES.map(country => <option key={country.code} value={country.name}>{countryNames.of(country.code) || country.name}</option>)}
                  </AppSelect>
                  {errText('country')}
                </div>
              </div>
            </Card>

            {/* 3. INVESTOR PROFILE */}
            <Card className="p-8 bg-white border-[#DDE8DF] shadow-sm space-y-8">
              <div className="flex items-center gap-3 border-b border-[#F0F8F2] pb-4">
                <Briefcase className="w-5 h-5 text-[#35B83A]" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#172B45]">{c(locale, "investorProfile")}</h3>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "accountPurpose")}</label>
                  <AppSelect value={form.accountPurpose} onChange={e => setForm({...form, accountPurpose: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold bg-[#F0F8F2] outline-none rounded-xl${errBorder('accountPurpose')}`}>
                    <option value="" disabled>{c(locale, "selectOption")}</option>
                    <option value="Portfolio Diversification">{c(locale, "diversification")}</option>
                    <option value="Speculative Trading">{c(locale, "speculativeTrading")}</option>
                    <option value="Hedging">{c(locale, "hedging")}</option>
                  </AppSelect>
                  {errText('accountPurpose')}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "netWorth")}</label>
                    <AppSelect value={form.netWorth} onChange={e => setForm({...form, netWorth: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold bg-[#F0F8F2] outline-none rounded-xl${errBorder('netWorth')}`}>
                    <option value="" disabled>{c(locale, "selectOption")}</option>
                      <option value="Less than $10,000">{c(locale, "less10k")}</option>
                      <option value="$10,000 - $50,000">{c(locale, "range10k50k")}</option>
                      <option value="Over $100,000">{c(locale, "over100k")}</option>
                    </AppSelect>
                    {errText('netWorth')}
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "annualIncome")}</label>
                    <AppSelect value={form.annualIncome} onChange={e => setForm({...form, annualIncome: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold bg-[#F0F8F2] outline-none rounded-xl${errBorder('annualIncome')}`}>
                    <option value="" disabled>{c(locale, "selectOption")}</option>
                      <option value="Less than $10,000">{c(locale, "less10k")}</option>
                      <option value="Over $100,000">{c(locale, "over100k")}</option>
                    </AppSelect>
                    {errText('annualIncome')}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">{c(locale, "employmentStatus")}</label>
                  <AppSelect value={form.employmentStatus} onChange={e => setForm({...form, employmentStatus: e.target.value})} className={`w-full p-3 border border-[#DDE8DF] text-xs font-bold bg-[#F0F8F2] outline-none rounded-xl${errBorder('employmentStatus')}`}>
                    <option value="" disabled>{c(locale, "selectOption")}</option>
                    <option value="Employed">{c(locale, "employed")}</option>
                    <option value="Self-Employed">{c(locale, "selfEmployed")}</option>
                    <option value="Unemployed">{c(locale, "unemployed")}</option>
                  </AppSelect>
                  {errText('employmentStatus')}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">Source of wealth</label>
                  <AppSelect value={form.sourceWealth} onChange={e => setForm({...form, sourceWealth: e.target.value})} className={`w-full rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-3 text-xs font-bold outline-none focus:border-[#172B45]${errBorder('sourceWealth')}`}>
                    <option value="" disabled>Select source of wealth</option>
                    <option value="Employment income">Employment income</option>
                    <option value="Business ownership">Business ownership</option>
                    <option value="Investments">Investments</option>
                    <option value="Savings">Savings</option>
                    <option value="Inheritance or gifts">Inheritance or gifts</option>
                    <option value="Pension">Pension</option>
                    <option value="Other">Other</option>
                  </AppSelect>
                  {errText('sourceWealth')}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold uppercase text-[#788596]">Funds originate from</label>
                  <AppSelect value={form.originFunds} onChange={e => setForm({...form, originFunds: e.target.value})} className={`w-full rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-3 text-xs font-bold outline-none focus:border-[#172B45]${errBorder('originFunds')}`}>
                    <option value="" disabled>Select country of origin</option>
                    {COUNTRIES.map(country => <option key={country.code} value={country.name}>{countryNames.of(country.code) || country.name}</option>)}
                  </AppSelect>
                  {errText('originFunds')}
                </div>
              </div>
            </Card>

            <button
              type="submit"
              disabled={isSaving}
              className={cn(
                "w-full h-11 text-xs font-semibold transition-colors rounded-lg",
                "bg-[#35B83A] text-white hover:bg-[#2CA331] disabled:opacity-50"
              )}
            >
              {isSaving ? c(locale, "savingProfile") : c(locale, "completeRegistration")}
            </button>
          </form>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card className="p-5 bg-white text-[#172B45] border-[#DDE8DF] space-y-3 rounded-xl">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E7F7E8] text-[#35B83A]">
                <Smartphone className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold text-[#172B45]">{c(locale, "identityNode")}</span>
            </div>
            <p className="text-xs text-[#788596] leading-relaxed">
              Your saved profile phone number is the official contact number used for M-Pesa prompts and supported withdrawals.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
