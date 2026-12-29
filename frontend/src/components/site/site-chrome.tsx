"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";
import { hueOfPath } from "@/lib/site";

/**
 * The navbar and footer around a page, in the hue of its section. The sign-in
 * screens leave the footer out.
 */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // The admin has a frame of its own: app/(dashboard)/admin/layout.tsx.
  if (pathname.startsWith("/admin")) return children;
  const hasFooter = pathname !== "/login" && pathname !== "/welcome";
  return (
    <div data-hue={hueOfPath(pathname)} className="contents">
      <Navbar />
      {children}
      {hasFooter && <Footer />}
    </div>
  );
}
