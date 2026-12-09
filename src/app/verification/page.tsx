'use client';

/**
 * @fileOverview Redirect gateway for consolidated account hub.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function VerificationRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/client/account?tab=verification');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F0F8F2] flex items-center justify-center">
      <div className="w-5 h-5 border-2 border-[#35B83A] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}
