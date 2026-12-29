"use client";

import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { ExternalLink, Menu, Search } from "lucide-react";

import { AlgorithmField } from "@/components/effects/algorithm-field";
import { AccountMenu } from "@/components/site/account-menu";
import { openCommandPalette } from "@/components/site/command-palette";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useFreshRole } from "@/hooks/use-fresh-role";
import { ADMIN_GROUPS, adminHref, adminSection, toAdminTab, type AdminTab } from "@/lib/admin-sections";
import { ALGORITHMS } from "@/lib/algorithms";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { isSyncProblem, useAdminAttention } from "@/store/admin-attention";
import { useAuthStore } from "@/store/auth";

/**
 * The frame round every admin page: who may come in, and the way between its
 * sections. The API refuses everyone who is not an admin on its own; this only
 * keeps them from an empty screen.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useAuthStore();
  useFreshRole();
  // The session is in localStorage, which the server cannot read. Until mounted,
  // both sides draw the same empty frame.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="min-h-dvh" />;
  if (!isAuthenticated || user?.role !== "ROLE_ADMIN") {
    return (
      <div className="container-page flex min-h-dvh flex-col items-center justify-center gap-8">
        <Brand />
        <Notice
          title={isAuthenticated ? "This part is for the club's admins" : "Sign in to open the admin"}
          className="w-full max-w-md"
          action={
            <>
              <Button asChild>
                <Link href={isAuthenticated ? "/" : "/login"}>{isAuthenticated ? "Go to the home page" : "Sign in"}</Link>
              </Button>
              {!isAuthenticated && (
                <Button asChild variant="outline">
                  <Link href="/">Home</Link>
                </Button>
              )}
            </>
          }
        >
          {isAuthenticated
            ? "Your account does not have admin access. A convenor can give it to you."
            : "Use the DAU account that has admin access."}
        </Notice>
      </div>
    );
  }
  return <Frame>{children}</Frame>;
}

function Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const active: AdminTab = pathname.startsWith("/admin/events")
    ? "events"
    : pathname.startsWith("/admin/cp-practice")
      ? "cpGroup"
      : toAdminTab(params.get("tab"));
  const [menuOpen, setMenuOpen] = useState(false);

  const loadPosts = useAdminAttention((s) => s.loadPosts);
  const loadHealth = useAdminAttention((s) => s.loadHealth);
  useEffect(() => {
    // Only the counts depend on these; the sections report their own failures.
    loadPosts().catch(() => undefined);
    loadHealth().catch(() => undefined);
  }, [loadPosts, loadHealth]);

  return (
    <div id="admin-frame" data-hue={adminSection(active).hue} className="lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <Script src="https://upload-widget.cloudinary.com/global/all.js" strategy="lazyOnload" />

      <aside className="sticky top-0 isolate hidden h-dvh flex-col overflow-hidden border-r border-hairline bg-surface/60 lg:flex">
        <div className="flex h-16 items-center px-5">
          <Brand />
        </div>
        <SectionNav active={active} />
        <div className="mt-auto flex items-center gap-1 border-t border-hairline bg-surface p-3">
          <SiteLink />
          <span className="ml-auto" />
          <SearchButton />
          <ThemeToggle />
        </div>
        <AlgorithmField algorithm="knight" className="absolute inset-x-0 bottom-22 -z-10 h-60 w-full opacity-50 [mask-image:linear-gradient(transparent,#000)]" />
        <p aria-hidden className="absolute bottom-16 left-5 -z-10 text-xs text-fg-subtle">
          Running: {ALGORITHMS.knight.name.split(",")[0]}
        </p>
      </aside>

      <div className="min-w-0">
        <div className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-hairline bg-background px-4 lg:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Admin menu" className="-ml-2">
                <Menu className="size-5" aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" aria-describedby={undefined} className="gap-0 data-[side=left]:w-[min(19rem,85vw)]">
              <div className="flex h-14 items-center px-5">
                <Brand />
              </div>
              <SheetTitle className="sr-only">Admin menu</SheetTitle>
              <SectionNav active={active} onPick={() => setMenuOpen(false)} />
              <div className="mt-auto flex items-center justify-between border-t border-hairline p-3">
                <SiteLink />
                <ThemeToggle />
              </div>
            </SheetContent>
          </Sheet>
          <span className="font-heading text-body font-medium">{adminSection(active).label}</span>
          <span className="ml-auto" />
          <SearchButton />
          <AccountMenu />
        </div>
        {children}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5 rounded-sm font-heading text-body font-medium tracking-tight">
      <Image src="/logo-mark.png" alt="" width={32} height={32} priority className="size-8 rounded-full" />
      <span>
        {site.name} <span className="text-fg-muted">admin</span>
      </span>
    </Link>
  );
}

function SearchButton() {
  return (
    <Button variant="ghost" size="icon-sm" onClick={openCommandPalette} aria-label="Search" title="Search (Ctrl K)">
      <Search aria-hidden />
    </Button>
  );
}

function SiteLink() {
  return (
    <Button asChild variant="ghost" size="sm">
      <Link href="/">
        <ExternalLink aria-hidden /> Back to the site
      </Link>
    </Button>
  );
}

/**
 * Between sections of /admin only the query changes, and everything needed is
 * already here, so the switch is made in the browser without asking the server.
 */
export function openAdminTab(event: MouseEvent<HTMLAnchorElement>, href: string) {
  const onDashboard = window.location.pathname === "/admin";
  if (!onDashboard || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  if (href !== window.location.pathname + window.location.search) {
    window.history.pushState(null, "", href);
    window.scrollTo(0, 0);
  }
}

function SectionNav({ active, onPick }: { active: AdminTab; onPick?: () => void }) {
  const posts = useAdminAttention((s) => s.posts?.length ?? 0);
  const problems = useAdminAttention((s) => s.health?.filter(isSyncProblem).length ?? 0);
  const waiting: Partial<Record<AdminTab, { count: number; words: string }>> = {
    blogs: { count: posts, words: "waiting" },
    sync: { count: problems, words: "need attention" },
  };

  return (
    <nav aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto px-3 pt-1 pb-4">
      {ADMIN_GROUPS.map((group) => (
        <div key={group.label ?? "top"} className="mb-4">
          {group.label && <p className="px-3 pb-1 text-xs font-semibold text-fg-subtle">{group.label}</p>}
          {group.sections.map(({ id, label, hue, icon: Icon }) => {
            const href = adminHref(id);
            const badge = waiting[id];
            return (
              <Link
                key={id}
                href={href}
                data-hue={hue}
                aria-current={active === id ? "page" : undefined}
                onClick={(event) => {
                  openAdminTab(event, href);
                  onPick?.();
                }}
                className={cn(
                  "relative flex h-10 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors lg:h-9",
                  active === id
                    ? "bg-ground text-foreground before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-primary"
                    : "text-fg-muted hover:bg-surface-2 hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0 text-primary" aria-hidden />
                {label}
                {badge && badge.count > 0 && (
                  <span className="ml-auto rounded-full bg-action px-1.5 text-xs font-bold text-on-action tabular-nums">
                    {badge.count}
                    <span className="sr-only"> {badge.words}</span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
