"use client";

import { useEffect, useState } from "react";

interface ProfileAvatarProps {
  user: any;
  profile: any;
  className?: string;
  alt?: string;
}

export default function ProfileAvatar({ user, profile, className = "h-full w-full object-cover", alt = "Account profile" }: ProfileAvatarProps) {
  const [privatePhoto, setPrivatePhoto] = useState<string | null>(null);
  const photoUrl = profile?.profile?.photoUrl;
  const initials = (profile?.profile?.fullName || user?.displayName || user?.email?.split("@")[0] || "SGM")
    .trim().split(/\s+/).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase();

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    if (typeof photoUrl !== "string" || !photoUrl.startsWith("/api/storage/profile-image") || typeof user?.getIdToken !== "function") {
      setPrivatePhoto(null);
      return;
    }
    void (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch(photoUrl, { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
        if (!response.ok) return;
        const blob = await response.blob();
        if (!blob.type.startsWith("image/") || cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPrivatePhoto(objectUrl);
      } catch (error) {
        console.warn("Could not load private profile image:", error);
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoUrl, user]);

  const uploaded = photoUrl?.startsWith("/api/storage/profile-image") ? privatePhoto : photoUrl;
  const source = uploaded || user?.photoURL;
  return source
    ? <img src={source} alt={alt} referrerPolicy="no-referrer" className={className} />
    : <span className="flex h-full w-full items-center justify-center">{initials || "SGM"}</span>;
}
