import type { Metadata, Viewport } from "next";
import "@deriv-com/smartcharts-champion/dist/smartcharts.css";
import "./globals.css";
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
import PwaRuntime from "@/components/layout/PwaRuntime";

export const metadata: Metadata = {
  title: {
    default: "Skydale Global Market | Trade Forex, Crypto and Commodities Online",
    template: "%s | Skydale Global Market"
  },
  description: "Trade forex, crypto, commodities and synthetic markets on Skydale Global Market. Open a free demo or live account and trade on a fast, secure online platform.",
  keywords: ["Forex Trading", "Crypto Derivatives", "Synthetic Markets", "Institutional Trading", "Skydale Global Market", "High-Speed Execution", "Online Broker"],
  authors: [{ name: "Skydale Global Market" }],
  creator: "Skydale Global Market",
  publisher: "Skydale Global Market",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://varbanmarkets.com'),
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Skydale Global Market',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: "Skydale Global Market | Trade Forex, Crypto and Commodities Online",
    description: "Access global derivatives and synthetic markets with millisecond-accurate execution and institutional-grade security.",
    siteName: 'Skydale Global Market',
    images: [
      {
        url: '/assets/hero.png',
        width: 1200,
        height: 630,
        alt: 'Skydale Global Market Trading Terminal',
      },
    ],
    locale: 'en_GB',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Skydale Global Market | Trade Forex, Crypto and Commodities',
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
      name: 'Skydale Global Market',
      legalName: 'Skydale Global Market',
      url: 'https://varbanmarkets.com',
      logo: 'https://varbanmarkets.com/assets/sgm-icon.svg',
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
      name: 'Skydale Global Market',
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
        <meta id="vm-theme-color" name="theme-color" content="#000000" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link id="varban-fonts" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Oswald:wght@400;500;600;700&display=swap" rel="stylesheet" media="print" />
        <script
          dangerouslySetInnerHTML={{
            __html: "(function(){try{var k='varban_theme';var s=localStorage.getItem(k)||'system';var m=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var d=s==='dark'||(s==='system'&&m);var r=document.documentElement;var c=d?'#000000':'#F8F4EF';r.classList.toggle('dark',d);r.dataset.theme=d?'dark':'light';r.style.colorScheme=d?'dark':'light';var meta=document.getElementById('vm-theme-color');if(meta)meta.content=c;}catch(e){}window.addEventListener('load',function(){var f=document.getElementById('varban-fonts');if(f)f.media='all';},{once:true});})();",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      </head>
      <body className="min-h-dvh flex flex-col bg-background text-foreground">
        <ThemeProvider>
        <FirebaseProvider>
          <I18nProvider>
            <ToastProvider>
              <RecaptchaBadgeControl />
              <ClientStorageCleanup />
              <PwaRuntime />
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
