"use client";

/**
 * @fileOverview Complete Profile gate page.
 * Every signed-in user must finish their profile (name, 18+ date of birth,
 * phone, country, address, investor questions) before using the workspace.
 */

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@/firebase";
import { createClient } from "@/lib/supabase/client";
import LoadingOverlay from "@/components/shared/LoadingOverlay";
import ProfileTab from "@/components/account/ProfileTab";
import { getProfileGaps } from "@/app/lib/profile-completion";

const DEFAULT_NEXT = "/client/dashboard";

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/client") || raw.startsWith("//") || raw.includes("\\")) return DEFAULT_NEXT;
  try {
    const u = new URL(raw, window.location.origin);
    if (u.origin !== window.location.origin || !u.pathname.startsWith("/client")) return DEFAULT_NEXT;
    return u.pathname + u.search + u.hash;
  } catch {
    return DEFAULT_NEXT;
  }
}

function CompleteProfileInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useUser();
  const supabase = createClient();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
  }, [user, loading, router]);

  // If the profile is already complete, don't show the form; continue on.
  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;
    supabase.from("profiles").select("*").eq("id", user.uid).maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (!error && data && getProfileGaps(data).length === 0) {
          router.replace(safeNext(searchParams.get("next")));
        } else {
          setChecked(true);
        }
      })
      .catch(() => { if (!cancelled) setChecked(true); });
    return () => { cancelled = true; };
  }, [user?.uid, supabase, router, searchParams]);

  const signOut = async () => {
    try {
      await createClient().auth.signOut();
    } finally {
      router.replace("/");
    }
  };

  if (loading || !user || !checked) return <LoadingOverlay message="Establishing Secure Routing" />;

  return (
    <div className="min-h-screen bg-[#F0F8F2] text-[#172B45]">
      <div className="max-w-5xl mx-auto px-4 md:px-8 pt-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-[#172B45]">Complete your profile</h1>
            <p className="text-sm text-[#788596] leading-relaxed max-w-xl">
              As a regulated trading platform we must verify who you are before you can use your account.
              Please provide your details below; you must be 18 or older. This takes about two minutes.
            </p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="shrink-0 rounded-lg border border-[#DDE8DF] bg-white px-4 py-2 text-xs font-semibold text-[#263445] hover:bg-[#F7FBF8] transition-colors"
          >
            Sign out
          </button>
        </div>
        <ProfileTab
          showGateBanner
          onCompleted={() => router.replace(safeNext(searchParams.get("next")))}
        />
      </div>
    </div>
  );
}

export default function CompleteProfilePage() {
  return (
    <Suspense fallback={<LoadingOverlay message="Establishing Secure Routing" />}>
      <CompleteProfileInner />
    </Suspense>
  );
}
