import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Skydale Global Market Support",
  description: "Get in touch with the Skydale Global Market support team for help with your account, funding, platform access or general enquiries. We reply by email.",
  alternates: {
    canonical: "/contact",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
