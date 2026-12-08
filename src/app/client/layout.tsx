import type { Metadata } from "next";
import BackgroundAutomationHost from "@/components/automations/BackgroundAutomationHost";
import ClientAuthGuard from "@/components/auth/ClientAuthGuard";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ClientAuthGuard>
      {children}
      <BackgroundAutomationHost />
    </ClientAuthGuard>
  );
}
