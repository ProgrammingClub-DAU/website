"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Footer } from "@/components/site/footer";
import { Navbar } from "@/components/site/navbar";

/**
 * The navbar and footer around a page. The admin area and the sign-in screens
 * leave the footer out.
 */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hasFooter = pathname !== "/login" && pathname !== "/welcome" && !pathname.startsWith("/admin");
  return (
    <>
      <Navbar />
      {children}
      {hasFooter && <Footer />}
    </>
  );
}
