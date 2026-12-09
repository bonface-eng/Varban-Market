"use client";

import Link from "next/link";
import { useUser } from "@/firebase";
import { useAccountMode } from "@/app/lib/use-account-mode";
import ProfileAvatar from "@/components/layout/ProfileAvatar";

export default function VpsGuideProfileSummary() {
  const { user } = useUser();
  const { profile } = useAccountMode();
  if (!user) return null;
  const name = profile?.profile?.fullName || user.displayName || user.email || "Account";
  return <div className="flex items-center justify-between gap-4 rounded-xl border border-[#DDE8DF] bg-white p-4">
    <div className="flex min-w-0 items-center gap-3">
      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[#DCE5F0] bg-[#F0F8F2]">
        <ProfileAvatar user={user} profile={profile} className="h-full w-full rounded-full object-cover" />
      </div>
      <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wider text-[#788596]">Signed in as</p><p className="truncate text-sm font-semibold text-[#172B45]">{name}</p><p className="truncate text-xs text-[#788596]">{user.email}</p></div>
    </div>
    <Link href="/client/account?tab=profile" className="shrink-0 text-xs font-semibold text-[#35B83A] hover:underline">Manage profile</Link>
  </div>;
}
