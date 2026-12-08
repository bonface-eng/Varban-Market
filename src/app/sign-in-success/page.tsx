"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/supabase/use-user";
import { createClient } from "@/lib/supabase/client";
import { authFetch } from "@/app/lib/auth-fetch";
import { Check, ArrowRight, ShieldCheck } from "lucide-react";

export default function SignInSuccessPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const [destination, setDestination] = useState("/client/dashboard");
  const [setupReady, setSetupReady] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [retry, setRetry] = useState(0);
  const processedUser = useRef("");
  const supabase = createClient();

  useEffect(() => {
    try {
      const next = sessionStorage.getItem("varban_signin_success_destination");
      if (next && next.startsWith("/client/") && !next.startsWith("//") && !next.includes(String.fromCharCode(92))) {
        const parsed = new URL(next, window.location.origin);
        if (parsed.origin === window.location.origin) setDestination(parsed.pathname + parsed.search + parsed.hash);
      }
    } catch {}
    if (!loading && (!user || !user.emailVerified)) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (loading || !user?.emailVerified || processedUser.current === user.id) return;
    processedUser.current = user.id;
    let active = true;
    void (async () => {
      setSetupError("");
      setSetupReady(false);
      try {
        let registration: Record<string, unknown> = {};
        try {
          const stored = sessionStorage.getItem("varban_registration_metadata");
          if (stored) registration = JSON.parse(stored) as Record<string, unknown>;
        } catch { throw new Error("Registration details could not be read. Sign out and restart registration."); }

        if (Object.keys(registration).length) {
          const { error: metadataError } = await supabase.auth.updateUser({ data: registration });
          if (metadataError) throw metadataError;
        }
        const referralCode = String(registration.pending_referral_code || user.user_metadata?.pending_referral_code || "");
        const response = await authFetch(user, "/api/account/identity", {
          method: "POST",
          body: JSON.stringify({ referralCode }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Account profile setup is not available yet.");
        try { sessionStorage.removeItem("varban_registration_metadata"); } catch {}
        if (active) setSetupReady(true);
      } catch (cause) {
        processedUser.current = "";
        if (active) setSetupError(cause instanceof Error ? cause.message : "Account setup could not be completed. Retry shortly.");
      }
    })();
    return () => { active = false; };
  }, [loading, user?.id, user?.emailVerified, retry]);

  const continueToPlatform = () => {
    try { sessionStorage.removeItem("varban_signin_success_destination"); } catch {}
    router.replace(destination);
  };

  if (loading || !user || !user.emailVerified || !setupReady) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[#F7F7F5] px-5">
        <div className="max-w-md text-center"><p className="text-xs font-semibold text-[#66716B]" role="status">{setupError ? "Your account needs one more setup step." : "Verifying your session and preparing your account…"}</p>{setupError && <><p role="alert" className="mt-3 text-sm text-red-700">{setupError}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-4 rounded-lg bg-[#173B32] px-5 py-3 text-sm font-semibold text-white">Retry setup</button></>}</div>
      </main>
    );
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center overflow-y-auto bg-[#F7F7F5] px-4 py-8">
      <section className="my-auto w-full max-w-[440px] rounded-2xl border border-[#E7EBE8] bg-white px-6 py-8 text-center shadow-[0_24px_80px_rgba(16,32,24,0.10)] sm:px-10 sm:py-10">
        <Link href="/client/dashboard" aria-label="Varban Markets dashboard" className="mx-auto mb-8 flex w-fit">
          <Image src="/assets/logo2.png" alt="Varban Markets" width={210} height={62} priority className="h-auto w-[170px] object-contain sm:w-[190px]" />
        </Link>
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF5EE]">
          <Check aria-hidden="true" className="h-7 w-7 stroke-[2.5] text-[#21834C]" />
        </div>
        <p className="mb-2 text-[9px] font-bold tracking-[0.2em] text-[#21834C]">AUTHENTICATED</p>
        <h1 className="text-2xl font-semibold tracking-tight text-[#17231F]">Sign-in successful</h1>
        <p className="mx-auto mt-2 max-w-[320px] text-sm leading-6 text-[#69756F]">
          Your identity has been verified and your trading account is ready.
        </p>
        <div className="mt-6 rounded-xl bg-[#F6F8F7] p-4 text-left">
          <p className="mb-3 text-[9px] font-bold tracking-[0.16em] text-[#7B8781]">ACCOUNT STATUS</p>
          <div className="flex items-center justify-between gap-3 py-2 text-xs">
            <span className="text-[#66716B]">Authentication</span>
            <span className="flex items-center gap-1.5 font-semibold text-[#243C30]"><Check className="h-3.5 w-3.5 text-[#21834C]" />Verified session</span>
          </div>
          <div className="my-1 h-px bg-[#E7EBE8]" />
          <div className="flex items-center justify-between gap-3 py-2 text-xs">
            <span className="text-[#66716B]">Security</span>
            <span className="flex items-center gap-1.5 font-semibold text-[#243C30]"><ShieldCheck className="h-3.5 w-3.5 text-[#21834C]" />Secure</span>
          </div>
          <div className="my-1 h-px bg-[#E7EBE8]" />
          <div className="flex items-center justify-between gap-3 py-2 text-xs">
            <span className="text-[#66716B]">Account</span>
            <span className="max-w-[190px] truncate text-right font-semibold text-[#243C30]">{user.email}</span>
          </div>
        </div>
        <button type="button" onClick={continueToPlatform} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#173B32] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#214B40] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173B32]">
          Continue to terminal <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>
        <p className="mt-4 text-[10px] leading-5 text-[#849089]">Your session is protected. Never share your login credentials.</p>
        <Link href="/client/dashboard" className="mt-5 inline-flex text-xs font-semibold text-[#0055FF] underline underline-offset-4">Open dashboard</Link>
      </section>
    </main>
  );
}
