import type { Metadata } from "next";
import Script from "next/script";
import { Archivo, JetBrains_Mono } from "next/font/google";
import "./globals.css";

import { ThemeProvider } from "@/components/site/theme-provider";
import { SiteChrome } from "@/components/site/site-chrome";
import { Toaster } from "@/components/ui/toast";
import { CommandPalette } from "@/components/site/command-palette";
import { SessionKeeper } from "@/components/site/session-keeper";
import { site } from "@/lib/site";

import { siteUrl } from "@/lib/site-url";

/**
 * The one text face. Its width axis is what makes a second display face
 * unnecessary: globals.css sets headings wide and leaves body text at normal
 * width. Self-hosted by next/font, so there is no request to Google.
 */
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

/** Code blocks in blog posts and comments. Not preloaded: most pages have none. */
const codeFont = JetBrains_Mono({
  variable: "--font-code",
  subsets: ["latin"],
  preload: false,
});

const description =
  "Contests, lectures, and a leaderboard synced from Codeforces and LeetCode, run by students at Dhirubhai Ambani University, Gandhinagar.";

export const metadata: Metadata = {
  // Share cards need absolute URLs. See lib/site-url.ts for where this comes from.
  metadataBase: new URL(siteUrl),
  title: {
    default: `${site.fullName} | Competitive Programming at DAU`,
    template: `%s | ${site.fullName}`,
  },
  description,
  applicationName: site.fullName,
  openGraph: {
    type: "website",
    siteName: site.fullName,
    title: `${site.fullName} — Competitive programming at DAU`,
    description,
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: site.fullName, description },
  // Google Search Console ownership check. Google's OAuth branding review
  // requires the home page to be verified to the account that owns the Cloud
  // project. The token is public by design (it is printed in the page), so it
  // is read from the environment only to avoid a code change per account.
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivo.variable} ${codeFont.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <a
            href="#main"
            className="sr-only rounded-control bg-action px-4 py-2 text-on-action focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[100]"
          >
            Skip to content
          </a>
          {/* The logo draws itself on the first visit to the home page in a session,
              in under three seconds. A press, a scroll or Escape skips it, and it
              does not play with reduced motion. */}
          <programming-club-intro overlay="" once="" only="/" speed="1.6" for="main" />
          <SiteChrome>
            <main id="main" className="flex-1 overflow-x-clip">
              {children}
            </main>
          </SiteChrome>
          <CommandPalette />
          <SessionKeeper />
          <Toaster />
          {/* Early, or the page would show before the intro that precedes it. */}
          <Script src="/club-intro.js" strategy="beforeInteractive" />
        </ThemeProvider>
      </body>
    </html>
  );
}
