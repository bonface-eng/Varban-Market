
'use client';

/**
 * @fileOverview Account identity protection and session security.
 */

import { useState, useEffect } from 'react';
import { Key, AlertTriangle, Smartphone } from 'lucide-react';
import { PASSWORD_POLICY } from '@/app/lib/password-policy';
import { Card } from '@/components/ui/card';
import { useUser } from '@/lib/supabase/use-user';
import { authFetch } from '@/app/lib/auth-fetch';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as c } from '@/app/lib/client-copy';
import StatusDialog, { DialogStatus } from '@/components/shared/StatusDialog';
import PhoneVerification from './PhoneVerification';
import TotpMfaManager from './TotpMfaManager';
import DeviceSecurityPanel from './DeviceSecurityPanel';
import SecurityQuestionsPanel from './SecurityQuestionsPanel';

export default function SecurityTab() {
  const { user } = useUser();
  const { locale } = useTranslation();
  const [profile, setProfile] = useState<{ phone?: string; phoneVerified?: boolean } | null>(null);
  const [profileError, setProfileError] = useState('');
  useEffect(() => {
    if (!user) { setProfile(null); setProfileError(''); return; }
    let active = true;
    setProfileError('');
    void authFetch(user, '/api/account/security/profile').then(async response => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Account security details are unavailable.');
      if (active) setProfile(result.profile || null);
    }).catch(error => {
      if (active) setProfileError(error instanceof Error ? error.message : 'Account security details could not be loaded.');
    });
    return () => { active = false; };
  }, [user?.uid]);
  const [needsUpgrade, setNeedsUpgrade] = useState(false);
  useEffect(() => {
    try { setNeedsUpgrade(sessionStorage.getItem('varban_password_upgrade') === '1'); } catch {}
  }, []);
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  
  const [dialog, setDialog] = useState<{ status: DialogStatus; title: string; message: string }>({
    status: null,
    title: '',
    message: ''
  });

  const handlePasswordReset = async () => {
    if (!user || passwordBusy) return;
    setPasswordBusy(true);
    try {
      const response = await authFetch(user, "/api/auth/password-otp", { method: "POST", body: JSON.stringify({ action: "request-change" }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not send a verification code.");
      setOtpRequested(true);
      setDialog({ status: "success", title: "Verification code sent", message: "A one-time code has been sent to your registered email. It expires in 10 minutes." });
    } catch (error) { setDialog({ status: "error", title: "Could not send code", message: error instanceof Error ? error.message : "Please try again later." }); }
    finally { setPasswordBusy(false); }
  };
  const handleConfirmPassword = async () => {
    if (!user || passwordBusy || !/^\d{6}$/.test(otpCode) || !newPassword) return;
    setPasswordBusy(true);
    try {
      const response = await authFetch(user, "/api/auth/password-otp", { method: "POST", body: JSON.stringify({ action: "confirm-change", code: otpCode, password: newPassword }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Password change failed.");
      setOtpRequested(false); setOtpCode(""); setNewPassword("");
      setDialog({ status: "success", title: "Password changed", message: "Your password has been changed. Sign in again on your devices." });
    } catch (error) { setDialog({ status: "error", title: "Password change failed", message: error instanceof Error ? error.message : "Please try again later." }); }
    finally { setPasswordBusy(false); }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <StatusDialog 
        status={dialog.status} 
        title={dialog.title} 
        message={dialog.message} 
        onClose={() => setDialog({ ...dialog, status: null })}
        actionLabel={(dialog as any).onAction ? 'Confirm Command' : undefined}
        onAction={(dialog as any).onAction}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-8 bg-white border-[#E4E4E4] space-y-6 shadow-sm">
          <div className="flex items-center gap-3 border-b border-[#F7F7F5] pb-4">
            <Key className="w-5 h-5 text-[#0055FF]" />
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#0A0A0A]">{c(locale, "securityCredentials")}</h3>
          </div>
          <div className="space-y-4">
            {needsUpgrade && (
              <div role="alert" className="flex items-start gap-3 p-4 border border-[#C9A227] bg-[#C9A227]/5 text-[10px] font-bold uppercase leading-relaxed text-[#8a6d10]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {c(locale, 'passwordPolicy', { length: PASSWORD_POLICY.minLength })}
                </span>
              </div>
            )}
            <div>
              <span className="text-[9px] font-bold text-[#6B7280] uppercase tracking-widest block mb-2">{c(locale, "passwordSync")}</span>
              {!otpRequested ? <button onClick={handlePasswordReset} disabled={passwordBusy} className="w-full py-4 bg-[#0A0A0A] text-white text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-[#0055FF] disabled:opacity-50">{passwordBusy ? "Sending…" : "Send password change OTP"}</button> : <div className="space-y-3 border border-[#E4E4E4] p-4">
                <label className="block"><span className="mb-1 block text-[9px] font-bold uppercase text-[#667085]">Email verification code</span><input value={otpCode} onChange={e=>setOtpCode(e.target.value.replace(/\D/g,"").slice(0,6))} inputMode="numeric" maxLength={6} placeholder="000000" className="w-full border border-[#E4E4E4] p-3 text-center tracking-[0.4em]"/></label>
                <label className="block"><span className="mb-1 block text-[9px] font-bold uppercase text-[#667085]">New password</span><input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={10} className="w-full border border-[#E4E4E4] p-3 text-xs"/></label>
                <button onClick={handleConfirmPassword} disabled={passwordBusy||otpCode.length!==6||!newPassword} className="w-full bg-[#0A0A0A] py-3 text-[10px] font-bold uppercase text-white disabled:opacity-50">{passwordBusy ? "Updating…" : "Verify code and change password"}</button>
                <button onClick={handlePasswordReset} disabled={passwordBusy} className="w-full py-2 text-[10px] font-bold uppercase text-[#667085]">Resend code</button>
              </div>}
            </div>
            <p className="text-[9px] text-[#6B7280] uppercase font-bold leading-relaxed bg-[#F7F7F5] p-4 border border-[#E4E4E4]">
              {c(locale, 'sessionSecurityNote')}
            </p>
          </div>
        </Card>

        <Card className="p-8 bg-white border-[#E4E4E4] space-y-6 shadow-sm">
          <div className="flex items-center gap-3 border-b border-[#F7F7F5] pb-4">
            <Smartphone className="w-5 h-5 text-[#0055FF]" />
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#0A0A0A]">{c(locale, "identityCheckSms")}</h3>
          </div>
          {profileError && <p role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B42318]">{profileError}</p>}
          <PhoneVerification
            currentPhone={profile?.phone}
            isVerified={profile?.phoneVerified}
          />
        </Card>
      </div>

      <TotpMfaManager />

      <SecurityQuestionsPanel />
      <DeviceSecurityPanel />
    </div>
  );
}
