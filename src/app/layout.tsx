import type { Metadata, Viewport } from "next";
import "./globals.css";
import "@deriv-com/smartcharts-champion/dist/smartcharts.css";
import "../../node_modules/@deriv-com/quill-ui/dist/assets/base.css";
import "../../node_modules/@deriv-com/quill-ui/dist/assets/base2.css";
import SiteChrome from "@/components/layout/SiteChrome";
import PublicPageViewport from "@/components/layout/PublicPageViewport";
import { FirebaseProvider } from "@/firebase";
import { I18nProvider } from "@/app/lib/i18n-context";
import { ThemeProvider } from "@/app/lib/theme-context";
import { ToastProvider } from "@/components/ui/toast";
import CookieConsent from "@/components/layout/CookieConsent";
import ChatSupport from "@/components/ChatSupport";
import RecaptchaBadgeControl from "@/components/layout/RecaptchaBadgeControl";
import ClientStorageCleanup from "@/components/layout/ClientStorageCleanup";

export const metadata: Metadata = {
  title: {
    default: "Varban Markets | Trade Forex, Crypto and Commodities Online",
    template: "%s | Varban Markets"
  },
  description: "Trade forex, crypto, commodities and synthetic markets on Varban Markets. Open a free demo or live account and trade on a fast, secure online platform.",
  keywords: ["Forex Trading", "Crypto Derivatives", "Synthetic Markets", "Institutional Trading", "Varban Markets", "High-Speed Execution", "Online Broker"],
  authors: [{ name: "Varban Markets Ltd" }],
  creator: "Varban Markets",
  publisher: "Varban Markets Ltd",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://varbanmarkets.com'),
  openGraph: {
    title: "Varban Markets | Trade Forex, Crypto and Commodities Online",
    description: "Access global derivatives and synthetic markets with millisecond-accurate execution and institutional-grade security.",
    siteName: 'Varban Markets',
    images: [
      {
        url: '/assets/hero.png',
        width: 1200,
        height: 630,
        alt: 'Varban Markets Trading Terminal',
      },
    ],
    locale: 'en_GB',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Varban Markets | Trade Forex, Crypto and Commodities',
    description: 'High-speed derivative execution and synthetic market infrastructure.',
    images: ['/assets/hero.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  userScalable: true,
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://varbanmarkets.com/#organization',
      name: 'Varban Markets',
      legalName: 'Varban Markets Ltd',
      url: 'https://varbanmarkets.com',
      logo: 'https://varbanmarkets.com/assets/logo.png',
      email: 'support@varbanmarkets.com',
      address: [
        {
          '@type': 'PostalAddress',
          addressCountry: 'SC',
          addressLocality: 'Victoria',
          addressRegion: 'Mahé',
        },
        {
          '@type': 'PostalAddress',
          addressLocality: 'London',
          addressCountry: 'GB',
        },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': 'https://varbanmarkets.com/#website',
      name: 'Varban Markets',
      url: 'https://varbanmarkets.com',
      publisher: { '@id': 'https://varbanmarkets.com/#organization' },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <script
          dangerouslySetInnerHTML={{
            __html: "(function(){try{var k='varban_theme';var s=localStorage.getItem(k)||'system';var m=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var d=s==='dark'||(s==='system'&&m);var r=document.documentElement;if(d){r.classList.add('dark');r.dataset.theme='dark';r.style.colorScheme='dark';}else{r.classList.remove('dark');r.dataset.theme='light';r.style.colorScheme='light';}}catch(e){}})();",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      </head>
      <body className="h-dvh min-h-dvh flex flex-col bg-[#F0F8F2] dark:bg-[#0B121B] overflow-hidden">
        <ThemeProvider>
        <FirebaseProvider>
          <I18nProvider>
            <ToastProvider>
              <RecaptchaBadgeControl />
              <ClientStorageCleanup />
              <SiteChrome position="header" />
              <PublicPageViewport>
                <main className="flex-grow flex-shrink-0 flex flex-col">
                  {children}
                </main>
                <SiteChrome position="footer" />
              </PublicPageViewport>
              <CookieConsent />
              <ChatSupport />
            </ToastProvider>
          </I18nProvider>
        </FirebaseProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
