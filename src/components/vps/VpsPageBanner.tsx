import Image from "next/image";
import type { ReactNode } from "react";

interface VpsPageBannerProps {
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  children?: ReactNode;
  compact?: boolean;
}

export default function VpsPageBanner({
  eyebrow,
  title,
  description,
  image,
  imageAlt,
  children,
  compact = false,
}: VpsPageBannerProps) {
  return (
    <section className={`relative isolate flex min-h-[250px] items-center overflow-hidden rounded-2xl border border-[#DCE4EF] bg-[#071629] ${compact ? "sm:min-h-[220px]" : "sm:min-h-[290px]"}`}>
      <Image
        src={image}
        alt={imageAlt}
        fill
        priority
        sizes="(max-width: 768px) 100vw, 1200px"
        className="object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#071629] via-[#071629]/90 to-[#071629]/35" />
      <div className={`relative z-10 max-w-3xl px-6 py-8 text-white sm:px-9 ${compact ? "sm:py-8" : "sm:py-10"}`}>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#B8CCF8]">{eyebrow}</p>
        <h1 className={`mt-3 max-w-2xl font-semibold tracking-tight ${compact ? "text-2xl sm:text-3xl" : "text-2xl sm:text-4xl"}`}>{title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-white/80 sm:text-base">{description}</p>
        {children && <div className="mt-5 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
