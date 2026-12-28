import { Suspense } from "react";
import type { Metadata } from "next";
import { Funnel_Display, Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";

import { ThemeProvider } from "@/components/site/theme-provider";
import { NavProgress } from "@/components/effects/nav-progress";
import { SiteChrome } from "@/components/site/site-chrome";
import { Toaster } from "@/components/ui/toast";
import { CommandPalette } from "@/components/site/command-palette";
import { SessionKeeper } from "@/components/site/session-keeper";
import { site } from "@/lib/site";

import { siteUrl } from "@/lib/site-url";

/** Text, numbers and controls. Both faces are self-hosted by next/font. */
const textFont = Geist({ variable: "--font-text", subsets: ["latin"] });

/** Headings and large figures. */
const displayFont = Funnel_Display({ variable: "--font-display", subsets: ["latin"] });

/** Code blocks in blog posts and comments. Not preloaded: most pages have none. */
const codeFont = JetBrains_Mono({
  variable: "--font-code",
  subsets: ["latin"],
  preload: false,
});

const description =
  "Contests, lectures, and a leaderboard synced from Codeforces and LeetCode, run by students at Dhirubhai Ambani University, Gandhinagar.";

/** Lets go after three seconds, in case the intro's script never arrives. */
const HOLD_FOR_INTRO = `try{if(!sessionStorage.getItem("programming-club:intro:v2")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){var d=document.documentElement.dataset;d.intro="wait";setTimeout(function(){if(d.intro==="wait"){delete d.intro}},3000)}}catch(e){}`;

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
      className={`${textFont.variable} ${displayFont.variable} ${codeFont.variable} h-full`}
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
          {/* The logo draws itself on the first visit of a session, whichever page
              that is. A press, a scroll or Escape skips it, and it does not play with
              reduced motion. The inline script covers the page until the film is
              ready, so nothing flashes up before it. */}
          <script dangerouslySetInnerHTML={{ __html: HOLD_FOR_INTRO }} />
          <script async src="/club-intro.js" />
          <programming-club-intro overlay="" once="" speed="1.25" for="main" suppressHydrationWarning />
          <Suspense>
            <NavProgress />
          </Suspense>
          <SiteChrome>
            <main id="main" className="flex-1 overflow-x-clip">
              {children}
            </main>
          </SiteChrome>
          <CommandPalette />
          <SessionKeeper />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
