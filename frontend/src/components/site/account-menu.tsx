"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, FileText, LogOut, Shield, User } from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth";

const itemClass =
  "flex cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm text-foreground outline-none data-highlighted:bg-surface-2 [&_svg]:size-4 [&_svg]:text-fg-muted";

/** Sign in for visitors; the member's own pages and sign out for everyone else. */
export function AccountMenu() {
  const router = useRouter();
  const { isAuthenticated, user, logout } = useAuthStore();
  // The session is in localStorage, which the server cannot read. Until mounted,
  // hold the space so the bar does not shift.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="h-9 w-20" aria-hidden />;
  if (!isAuthenticated || !user) {
    return (
      <Button asChild size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
    );
  }

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className="inline-flex h-9 items-center gap-2 rounded-control pr-2 pl-1 text-sm font-medium transition-colors hover:bg-surface-2 data-[state=open]:bg-surface-2">
        <Avatar src={user.avatarUrl} name={user.fullName || "Member"} size={28} />
        <span className="hidden max-w-28 truncate xl:block">{user.fullName?.split(" ")[0] || "Account"}</span>
        <ChevronDown className="size-3.5 text-fg-muted" aria-hidden />
        <span className="sr-only">Your account</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[60] w-60 rounded-panel border border-border bg-surface p-1.5 shadow-float"
        >
          <div className="border-b border-hairline px-2.5 pt-1.5 pb-2.5">
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            <p className="truncate text-xs text-fg-muted">{user.email}</p>
          </div>
          <div className="pt-1.5">
            <DropdownMenu.Item asChild className={itemClass}>
              <Link href={user.id ? `/profile/${user.id}` : "/profile"}>
                <User aria-hidden /> Your profile
              </Link>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild className={itemClass}>
              <Link href="/blog/mine">
                <FileText aria-hidden /> Your posts
              </Link>
            </DropdownMenu.Item>
            {user.role === "ROLE_ADMIN" && (
              <DropdownMenu.Item asChild className={itemClass}>
                <Link href="/admin">
                  <Shield aria-hidden /> Admin
                </Link>
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item
              className={itemClass}
              onSelect={() => {
                logout();
                router.push("/login");
              }}
            >
              <LogOut aria-hidden /> Sign out
            </DropdownMenu.Item>
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
