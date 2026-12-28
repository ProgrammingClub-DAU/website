"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Menu, Search } from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { AccountMenu } from "@/components/site/account-menu";
import { openCommandPalette } from "@/components/site/command-palette";
import { GitHubMark } from "@/components/site/github-mark";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { dashboardService } from "@/lib/services/dashboard";
import { moreNavItems, primaryNavItems, site, type NavItem } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";

const ClubMarkReveal = dynamic(() => import("@/components/site/club-mark-reveal").then((m) => m.ClubMarkReveal), {
  ssr: false,
});

/** The logo draws itself when pressed; the name beside it goes home. */
function Wordmark() {
  const [playing, setPlaying] = useState(false);
  const stop = useCallback(() => setPlaying(false), []);
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap">
      <button type="button" onClick={() => setPlaying(true)} aria-label="Draw the club mark" className="rounded-full">
        <Image src="/logo-mark.png" alt="" width={32} height={32} priority className="size-8 rounded-full" />
      </button>
      <Link href="/" className="rounded-sm font-heading text-sm font-medium tracking-tight sm:text-body">
        {site.name} <span className="font-medium text-fg-muted max-sm:sr-only">{site.suffix}</span>
      </Link>
      {playing && <ClubMarkReveal onClose={stop} />}
    </div>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const { isAuthenticated, user, syncUser } = useAuthStore();
  const userId = user?.id;

  // Roles change while a member is signed in, and nothing tells this browser.
  // Reading the profile once per load keeps the menu honest without a sign-out.
  // A failed read keeps the stored role; the API enforces the real one anyway.
  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    let cancelled = false;
    dashboardService
      .getProfile()
      .then((profile) => {
        if (cancelled) return;
        syncUser({ role: profile.role, clubRole: profile.clubRole, avatarUrl: profile.avatarUrl });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userId, syncUser]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const linkClass = (active: boolean) =>
    cn(
      "relative inline-flex h-16 items-center px-3 text-sm font-medium transition-colors focus-visible:-outline-offset-4",
      "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5",
      active ? "text-foreground after:bg-primary" : "text-fg-muted hover:text-foreground"
    );

  return (
    <header className="sticky top-0 z-50 border-b border-hairline bg-[var(--nav-bg)]">
      <div className="container-page flex h-16 items-center gap-3 sm:gap-6">
        <Wordmark />

        <nav aria-label="Main" className="hidden items-center lg:flex">
          {primaryNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={linkClass(isActive(item.href))}
            >
              {item.label}
            </Link>
          ))}
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger className={cn(linkClass(moreNavItems.some((i) => isActive(i.href))), "gap-1")}>
              More <ChevronDown className="size-3.5" aria-hidden />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={4}
                className="z-[60] grid w-[30rem] grid-cols-2 gap-0.5 rounded-panel border border-border bg-surface p-1.5 shadow-float"
              >
                {moreNavItems.map((item) => (
                  <DropdownMenu.Item key={item.href} asChild>
                    <Link
                      href={item.href}
                      className="rounded-control px-3 py-2.5 outline-none data-highlighted:bg-surface-2"
                    >
                      <span className="block text-sm font-semibold">{item.label}</span>
                      <span className="block text-meta text-fg-muted">{item.description}</span>
                    </Link>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={openCommandPalette} aria-label="Search the site" title="Search (Ctrl K)">
            <Search aria-hidden />
          </Button>
          <ThemeToggle className="max-sm:hidden" />
          <div className="ml-1">
            <AccountMenu />
          </div>
          <MobileMenu isActive={isActive} />
        </div>
      </div>
    </header>
  );
}

function MobileMenu({ isActive }: { isActive: (href: string) => boolean }) {
  const link = (item: NavItem) => (
    <SheetClose asChild key={item.href}>
      <Link
        href={item.href}
        aria-current={isActive(item.href) ? "page" : undefined}
        className={cn(
          "flex min-h-11 items-center rounded-control px-3 text-base font-medium",
          isActive(item.href) ? "bg-surface-2 text-foreground" : "text-fg-muted"
        )}
      >
        {item.label}
      </Link>
    </SheetClose>
  );

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Open menu" className="lg:hidden">
          <Menu className="size-5" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" aria-describedby={undefined} className="gap-0 data-[side=right]:w-[min(20rem,85vw)]">
        <SheetHeader className="border-b border-hairline px-6 py-4">
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        <nav aria-label="Main" className="flex-1 overflow-y-auto p-3">
          {primaryNavItems.map(link)}
          <div className="mx-3 my-2 border-t border-hairline" />
          {moreNavItems.map(link)}
          <a
            href={site.github}
            target="_blank"
            rel="noreferrer noopener"
            className="flex min-h-11 items-center gap-2.5 rounded-control px-3 text-base font-medium text-fg-muted"
          >
            <GitHubMark className="size-4" /> GitHub
          </a>
          <div className="mt-2 flex min-h-11 items-center justify-between border-t border-hairline px-3 pt-3 text-base font-medium text-fg-muted sm:hidden">
            Light or dark
            <ThemeToggle />
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
