'use client';

import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, LockKeyhole, ShieldAlert, ShieldCheck } from "lucide-react";
import { initializeFirebase, useUser } from "@/firebase";

type GateScreen = "loading" | "create" | "confirm" | "verify" | "denied" | "error";

/**
 * @fileOverview Admin PIN authentication gate.
 * Protects the /admin namespace with an additional numeric PIN factor.
 * Hardened JSON parsing to prevent runtime crashes.
 */
export default function AdminPinGate({ children }: { children: ReactNode }) {
  const { user, loading } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [screen, setScreen] = useState<GateScreen>("loading");
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [revalidating, setRevalidating] = useState(false);

  const tokenHeaders = useCallback(async () => {
    if (!user) throw new Error("Sign in to continue.");
    return { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" };
  }, [user]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    let active = true;
    setRevalidating(true);
    setUnlocked(false);
    (async () => {
      try {
        const response = await fetch("/api/admin/pin", {
          method: "GET",
          headers: await tokenHeaders(),
          credentials: "same-origin",
          cache: "no-store",
        });
        
        if (!active) return;
        
        if (response.status === 403) {
          setUnlocked(false);
          setScreen("denied");
          return;
        }
        
        // Always check response.ok and catch JSON parse errors to avoid column 1 error
        if (!response.ok) {
          const detail = await response.json().catch(() => ({}));
          throw new Error(detail.error || `Admin security error (${response.status})`);
        }
        
        const data = await response.json().catch(() => ({}));
        
        // The signed, HttpOnly cookie is the source of truth. A reload should
        // resume an already-unlocked admin session instead of prompting again.
        if (data.sessionActive === true) {
          setUnlocked(true);
          return;
        }
        setScreen(data.configured ? "verify" : "create");
      } catch (err) {
        if (active) {
          setUnlocked(false);
          setError(err instanceof Error ? err.message : "Unable to load admin security.");
          setScreen("error");
        }
      } finally {
        if (active) setRevalidating(false);
      }
    })();
    return () => { active = false; };
  }, [loading, user, pathname, router, tokenHeaders]);

  // Re-check admin identity and the HttpOnly PIN cookie when returning through
  // browser history, including pages restored from the back/forward cache.
  useEffect(() => {
    let active = true;
    let checking = false;
    const revalidateAdminPage = async () => {
      if (checking || !user) return;
      checking = true;
      setRevalidating(true);
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/admin/pin", {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "same-origin",
          cache: "no-store",
        });
        
        if (!active) return;

        if (!response.ok) {
          setUnlocked(false);
          router.replace("/login?next=%2Fadmin");
          return;
        }
        
        const data = await response.json().catch(() => ({}));
        setUnlocked(data.sessionActive === true);
        if (data.sessionActive !== true) setScreen(data.configured ? "verify" : "create");
      } catch {
        if (active) {
          setUnlocked(false);
          router.replace("/login?next=%2Fadmin");
        }
      } finally {
        checking = false;
        if (active) setRevalidating(false);
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void revalidateAdminPage();
    };
    const onPopState = () => void revalidateAdminPage();
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", onPopState);
    return () => {
      active = false;
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("popstate", onPopState);
    };
  }, [router, user]);

  const sendPin = async (action: "setup" | "verify", enteredPin: string, confirmPin?: string) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/pin", {
        method: "POST",
        headers: await tokenHeaders(),
        credentials: "same-origin",
        body: JSON.stringify({ action, pin: enteredPin, ...(confirmPin ? { confirmPin } : {}) }),
      });
      
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "PIN verification failed.");
      
      setUnlocked(true);
      setPin("");
      setFirstPin("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "PIN verification failed.");
      setPin("");
      if (action === "setup") setScreen("create");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (screen === "create") {
      if (!/^\d{6,12}$/.test(pin)) {
        setError("Choose a PIN containing 6–12 digits.");
        return;
      }
      setFirstPin(pin);
      setPin("");
      setError("");
      setScreen("confirm");
      return;
    }
    if (screen === "confirm") {
      if (pin !== firstPin) {
        setError("The PINs do not match. Re-enter the confirmation PIN.");
        setPin("");
        return;
      }
      await sendPin("setup", firstPin, pin);
      return;
    }
    if (screen === "verify") {
      await sendPin("verify", pin);
    }
  };

  if (revalidating) {
    return <div className="min-h-screen grid place-items-center bg-[#F0F8F2]"><Loader2 className="w-7 h-7 animate-spin text-[#35B83A]" /></div>;
  }

  if (unlocked) return <>{children}</>;

  if (loading || screen === "loading") {
    return <div className="min-h-screen grid place-items-center bg-[#F0F8F2]"><Loader2 className="w-7 h-7 animate-spin text-[#35B83A]" /></div>;
  }

  if (screen === "denied") {
    return (
      <div className="min-h-screen grid place-items-center bg-[#F0F8F2] p-5">
        <div className="w-full max-w-md rounded-2xl bg-white border border-[#DDE8DF] p-8 text-center">
          <ShieldAlert className="w-10 h-10 text-[#DC2626] mx-auto mb-4" />
          <h1 className="text-lg font-bold text-[#172B45]">Administrator access required</h1>
          <p className="text-sm text-[#788596] mt-2">This account is not authorized to enter the administration portal.</p>
          <button onClick={() => router.replace("/client/dashboard")} className="mt-6 rounded-lg bg-[#35B83A] hover:bg-[#2CA331] px-5 py-2.5 text-xs font-semibold text-white transition-colors">Return to workspace</button>
        </div>
      </div>
    );
  }

  const isSetup = screen === "create" || screen === "confirm";
  const title = screen === "create" ? "Create your admin PIN" : screen === "confirm" ? "Confirm your admin PIN" : screen === "verify" ? "Enter your admin PIN" : "Admin security unavailable";
  const description = screen === "create"
    ? "Set a private 6–12 digit PIN. You will confirm it on the next screen."
    : screen === "confirm"
      ? "Enter the same PIN again to confirm and activate your protected admin session."
      : screen === "verify"
        ? "Your admin account is verified. Enter your PIN to unlock the administration portal."
        : error || "The secure PIN service could not be reached.";

  return (
    <main className="min-h-screen bg-[#F0F8F2] flex items-center justify-center p-5">
      <section className="w-full max-w-md rounded-2xl bg-white border border-[#DDE8DF]">
        <div className="p-7 sm:p-9">
          <div className="w-12 h-12 rounded-xl bg-[#E7F7E8] border border-[#35B83A]/20 flex items-center justify-center mb-6">
            {screen === "error" ? <ShieldAlert className="w-6 h-6 text-[#DC2626]" /> : isSetup ? <LockKeyhole className="w-6 h-6 text-[#35B83A]" /> : <ShieldCheck className="w-6 h-6 text-[#35B83A]" />}
          </div>
          <p className="text-xs font-semibold text-[#248F29] mb-1.5">Varban Markets · Secure administration</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#172B45]">{title}</h1>
          <p className="text-sm leading-6 text-[#788596] mt-2">{description}</p>
          {screen !== "error" && (
            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              <label className="block">
                <span className="block text-xs font-semibold text-[#263445] mb-2">
                  {screen === "confirm" ? "Confirm PIN" : "Numeric PIN"}
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete={screen === "verify" ? "current-password" : "new-password"}
                  maxLength={12}
                  minLength={6}
                  value={pin}
                  onChange={event => setPin(event.target.value.replace(/\D/g, "").slice(0, 12))}
                  placeholder="••••••"
                  aria-label={screen === "confirm" ? "Confirm admin PIN" : "Admin PIN"}
                  className="w-full h-13 rounded-lg px-4 border border-[#DDE8DF] bg-[#F7FBF8] text-center text-xl tracking-[0.45em] font-mono outline-none focus:border-[#35B83A] focus:ring-2 focus:ring-[#35B83A]/15"
                  required
                  autoFocus
                />
              </label>
              {error && <p role="alert" className="text-xs text-[#DC2626]">{error}</p>}
              <button type="submit" disabled={busy || pin.length < 6} className="w-full h-11 rounded-lg bg-[#35B83A] text-white text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-2 hover:bg-[#2CA331] transition-colors">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {busy ? "Securing session..." : screen === "create" ? "Continue" : screen === "confirm" ? "Confirm and activate" : "Unlock admin portal"}
              </button>
              {screen === "confirm" && (
                <button type="button" onClick={() => { setPin(""); setFirstPin(""); setError(""); setScreen("create"); }} className="w-full text-xs font-semibold text-[#788596] hover:text-[#248F29]">
                  Start again
                </button>
              )}
            </form>
          )}
          {screen === "error" && (
            <button onClick={() => window.location.reload()} className="mt-6 w-full h-11 rounded-lg bg-[#35B83A] hover:bg-[#2CA331] text-white text-sm font-semibold transition-colors">Retry</button>
          )}
          <div className="mt-7 pt-5 border-t border-[#DDE8DF] flex items-center justify-between">
            <span className="text-xs font-medium text-[#788596]">{user?.email || "Authorized administrator"}</span>
            <button onClick={() => router.replace("/client/dashboard")} className="flex items-center gap-1 text-xs font-semibold text-[#788596] hover:text-[#248F29]"><ArrowLeft className="w-3.5 h-3.5" /> Exit</button>
          </div>
        </div>
      </section>
    </main>
  );
}
