
'use client';

import React, { useState, useEffect } from 'react';
import { Smartphone, CheckCircle2, Loader2, AlertTriangle } from 'lucide-react';
import { useUser } from '@/firebase';
import { authFetch } from '@/app/lib/auth-fetch';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as copy } from '@/app/lib/client-copy';

interface PhoneVerificationProps {
  currentPhone?: string;
  isVerified?: boolean;
}

export default function PhoneVerification({ currentPhone, isVerified: initialVerified }: PhoneVerificationProps) {
  const { locale } = useTranslation();
  const { user } = useUser();
  const [phoneNumber, setPhoneNumber] = useState(currentPhone || '');
  const [isVerified, setIsVerified] = useState(initialVerified);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [confirmDisable, setConfirmDisable] = useState(false);

  useEffect(() => {
    let timer: any;
    if (resendTimer > 0) {
      timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendTimer]);

  const handleSendOtp = async () => {
    if (!phoneNumber || loading) return;
    setLoading(true);
    setError(null);

    try {
      const resp = await authFetch(user, '/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber })
      });
      
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error);

      setOtpSent(true);
      setResendTimer(60);
    } catch (err: any) {
      setError(copy(locale, 'sendCodeFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || loading) return;
    setLoading(true);
    setError(null);

    try {
      const resp = await authFetch(user, '/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber, code: otpCode })
      });
      
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error);

      setIsVerified(true);
      setOtpSent(false);
    } catch (err: any) {
      setError(copy(locale, 'verifyCodeFailed'));
    } finally {
      setLoading(false);
    }
  };

  if (isVerified) {
    return (
      <>
      <div className="p-5 border border-[#35B83A] bg-[#35B83A]/5 flex items-center justify-between rounded-xl">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#35B83A] flex items-center justify-center text-white">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#35B83A] uppercase tracking-widest block">{copy(locale, "phoneVerified")}</span>
            <span className="text-xs font-mono font-bold text-[#172B45]">{phoneNumber}</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className="text-[8px] font-bold uppercase tracking-widest text-[#35B83A] bg-white border border-[#35B83A] px-2 py-1">{copy(locale, "securePhoneActive")}</span>
          {!confirmDisable ? (
            <button type="button" onClick={() => setConfirmDisable(true)} className="text-[9px] font-bold uppercase tracking-wider text-[#788596] underline underline-offset-2 hover:text-[#C43D3D]">Disable verification</button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[9px] text-[#788596]">Turn off?</span>
              <button type="button" disabled={loading} onClick={async () => {
                setLoading(true); setError(null);
                try {
                  const response = await authFetch(user, '/api/account/phone-verification/disable', { method: 'POST' });
                  const result = await response.json().catch(() => ({}));
                  if (!response.ok) throw new Error(result.error || 'Could not disable phone verification.');
                  setIsVerified(false); setOtpSent(false); setOtpCode(''); setConfirmDisable(false);
                } catch (err: any) {
                  setError(err?.message || 'Could not disable phone verification.');
                } finally { setLoading(false); }
              }} className="text-[9px] font-bold uppercase text-[#C43D3D] disabled:opacity-50">{loading ? 'Disabling…' : 'Confirm'}</button>
              <button type="button" disabled={loading} onClick={() => setConfirmDisable(false)} className="text-[9px] font-bold uppercase text-[#788596]">Keep</button>
            </div>
          )}
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-[10px] text-[#C43D3D]">{error}</p>}
      </>
    );
  }

  return (
    <div className="space-y-4">
      {!otpSent ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block">{copy(locale, "registeredPhone")}</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-grow">
                <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#788596]" />
                <input 
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+44 7000 000000"
                  className="w-full p-3 pl-10 border border-[#DDE8DF] text-xs font-mono outline-none focus:border-[#35B83A] bg-white rounded-xl"
                />
              </div>
              <button 
                type="button"
                onClick={handleSendOtp}
                disabled={loading || !phoneNumber}
                className="w-full sm:w-auto px-6 py-3 bg-[#172B45] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#35B83A] disabled:opacity-40 transition-all shadow-sm rounded-xl"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify"}
              </button>
            </div>
          </div>
          <p className="text-[9px] text-[#788596] uppercase font-bold leading-relaxed">
            {copy(locale, "sendSmsNote")}
          </p>
        </div>
      ) : (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="p-4 bg-[#35B83A]/5 border border-[#35B83A]/20 flex items-center justify-between rounded-xl">
            <span className="text-[10px] font-bold text-[#35B83A] uppercase">{copy(locale, "codeSentTo", { phone: phoneNumber })}</span>
            <button 
              type="button"
              onClick={() => setOtpSent(false)} 
              className="text-[9px] font-bold uppercase underline text-[#788596] hover:text-[#172B45]"
            >
              Change Number
            </button>
          </div>
          
          <div className="space-y-2">
            <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block">{copy(locale, "enterCode")}</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input 
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="flex-grow p-4 border-2 border-[#172B45] text-2xl font-mono font-bold tracking-[0.5em] text-center outline-none rounded-xl bg-[#F0F8F2]"
                maxLength={6}
              />
              <button 
                type="button"
                onClick={handleVerifyOtp}
                disabled={loading || otpCode.length < 6}
                className="w-full sm:w-auto px-8 py-4 bg-[#35B83A] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#172B45] disabled:opacity-40 transition-all shadow-lg rounded-xl"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm"}
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center">
            <p className="text-[9px] text-[#788596] uppercase font-bold">{copy(locale, "expiresIn")}</p>
            <button 
              type="button"
              disabled={resendTimer > 0 || loading}
              onClick={handleSendOtp}
              className="text-[9px] font-bold uppercase text-[#35B83A] disabled:text-[#788596]"
            >
              {resendTimer > 0 ? copy(locale, "resendIn", { seconds: resendTimer }) : copy(locale, "resendCode")}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 bg-[#C43D3D]/5 border border-[#C43D3D]/20 text-[9px] font-bold text-[#C43D3D] uppercase flex items-center gap-2 rounded-xl">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
