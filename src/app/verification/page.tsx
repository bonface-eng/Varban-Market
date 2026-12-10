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
    <div className="min-h-screen bg-[#F8F4EF] flex items-center justify-center">
      <div className="w-5 h-5 border-2 border-[#F36B0B] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}
