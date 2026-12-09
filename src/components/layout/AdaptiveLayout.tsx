'use client';

/**
 * @fileOverview Adaptive shell for public content that is also available to
 * signed-in users (help articles, market pages and news).
 *
 * Wait for Firebase auth to resolve before choosing a shell. Root SiteChrome
 * intentionally suppresses public chrome on these routes while auth resolves,
 * so rendering public content early would briefly leave the page without either
 * the public header/footer or the authenticated workspace navigation.
 */

import { useUser } from "@/firebase";
import AuthedLayout from "@/components/layout/AuthedLayout";
import LoadingOverlay from "@/components/shared/LoadingOverlay";

interface AdaptiveLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  /** Set when the page renders its own <h1> (hero banners, articles). */
  ownHeading?: boolean;
}

export default function AdaptiveLayout({ children, title, subtitle, ownHeading = false }: AdaptiveLayoutProps) {
  const { user, loading } = useUser();

  // Keep the shell decision in sync with SiteChrome during Firebase startup.
  if (loading) return <LoadingOverlay />;

  if (user) {
    return <AuthedLayout title={title} subtitle={subtitle}>{children}</AuthedLayout>;
  }

  if (ownHeading) {
    return <div className="bg-[#F0F8F2] flex-grow text-[#172B45]">{children}</div>;
  }

  return (
    <div className="bg-[#F0F8F2] flex-grow text-[#172B45]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <header className="border-b border-[#DDE8DF] pb-5 mb-7">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#172B45]">{title}</h1>
          {subtitle && (
            <p className="text-sm text-[#788596] mt-2 leading-relaxed max-w-3xl">{subtitle}</p>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}
