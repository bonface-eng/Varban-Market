'use client';

import { useEffect, useState, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { initializeFirebase, useUser } from "@/firebase";
import LoadingOverlay from "@/components/shared/LoadingOverlay";

/**
 * Unified Route Protection.
 * Ensures the session is alive and handles restoration after reloads or 
 * history navigation (back/forward) without unnecessary sign-outs.
 */
export default function ClientAuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const [restoringSession, setRestoringSession] = useState(false);
  const checkInFlight = useRef(false);

  // 1. Primary Auth State Redirect
  useEffect(() => {
    if (loading || restoringSession) return;
    
    const next = pathname && pathname.startsWith("/") ? pathname : "/client/dashboard";
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (!user.emailVerified) {
      router.replace(`/verify-email?next=${encodeURIComponent(next)}`);
    }
  }, [loading, user, pathname, router, restoringSession]);

  // 2. Browser History & BFCache Restoration
  useEffect(() => {
    let active = true;

    const revalidateSession = async () => {
      if (checkInFlight.current) return;
      checkInFlight.current = true;
      setRestoringSession(true);

      try {
        const { auth } = initializeFirebase();
        const currentUser = auth.currentUser;
        
        // If we don't have a synchronous user, give the persistence layer a moment
        if (!currentUser) {
          // Wait briefly for persistence restoration
          await new Promise(resolve => setTimeout(resolve, 300));
        }

        const freshUser = auth.currentUser;
        if (freshUser) {
          await freshUser.reload();
          await freshUser.getIdToken(true); // Force refresh to verify session validity
          if (!freshUser.emailVerified && active) {
            const next = pathname && pathname.startsWith("/") ? pathname : "/client/dashboard";
            router.replace(`/verify-email?next=${encodeURIComponent(next)}`);
          }
        }

        if (active) setRestoringSession(false);
      } catch (error) {
        if (active) {
          const next = pathname && pathname.startsWith("/") ? pathname : "/client/dashboard";
          router.replace(`/login?next=${encodeURIComponent(next)}`);
        }
      } finally {
        checkInFlight.current = false;
      }
    };

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void revalidateSession();
    };
    
    const onPopState = () => void revalidateSession();

    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", onPopState);

    return () => {
      active = false;
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("popstate", onPopState);
    };
  }, [pathname, router]);

  if (loading || restoringSession) return <LoadingOverlay message="" />;
  if (!user || !user.emailVerified) return null;

  return <>{children}</>;
}
