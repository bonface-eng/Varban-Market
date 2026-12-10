'use client';

/**
 * @fileOverview Redirect gateway for consolidated funds hub.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function TransactionsRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/client/wallet?tab=activity');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F8F4EF] flex items-center justify-center">
      <div className="w-5 h-5 border-2 border-[#F36B0B] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}
