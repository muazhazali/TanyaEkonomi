import type { Metadata, Viewport } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { BootScript } from "@/components/theme-language";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "TanyaEkonomi — Malaysian financial data assistant",
    template: "%s · TanyaEkonomi",
  },
  description:
    "Ask questions about Malaysia's economy and receive verified, source-linked answers from official Bank Negara Malaysia datasets. Independent, bilingual and open source.",
  applicationName: "TanyaEkonomi",
  authors: [{ name: "TanyaEkonomi contributors" }],
  keywords: [
    "Malaysia",
    "Bank Negara Malaysia",
    "OPR",
    "exchange rates",
    "economic data",
    "open data",
    "TanyaEkonomi",
  ],
  openGraph: {
    type: "website",
    siteName: "TanyaEkonomi",
    title: "TanyaEkonomi — Malaysian financial data assistant",
    description:
      "Verified, source-linked answers from official Bank Negara Malaysia datasets.",
    locale: "en_MY",
    alternateLocale: ["ms_MY"],
  },
  twitter: {
    card: "summary_large_image",
    title: "TanyaEkonomi",
    description:
      "Verified, source-linked answers from official Bank Negara Malaysia datasets.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-lang="en"
      suppressHydrationWarning
      className="h-full"
    >
      <head>
        <BootScript />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground antialiased">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
