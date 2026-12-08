import type { Metadata } from "next";
import AdminPinGate from "@/components/admin/AdminPinGate";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminPinGate>{children}</AdminPinGate>;
}
