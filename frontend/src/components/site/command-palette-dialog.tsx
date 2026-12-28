"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";
import { Command } from "cmdk";
import { Search } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { ADMIN_SECTIONS, adminHref } from "@/lib/admin-sections";
import { dashboardService } from "@/lib/services/dashboard";
import { navItems } from "@/lib/site";
import { useAuthStore } from "@/store/auth";
import type { PublicMember } from "@/types/api";

const itemClass =
  "flex cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-sm outline-none data-[selected=true]:bg-surface-2";
const groupClass =
  "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-fg-muted";

/** Jump to a page, or find a member by name or handle. */
export function CommandPaletteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<PublicMember[]>([]);
  const term = useDeferredValue(query.trim());

  useEffect(() => {
    if (term.length < 2) {
      setMembers([]);
      return;
    }
    let ignore = false;
    // Wait for a pause in typing before asking the server.
    const timer = window.setTimeout(() => {
      dashboardService
        .getMembers(term, 0, 6)
        .then((res) => !ignore && setMembers(res.content))
        .catch(() => !ignore && setMembers([]));
    }, 200);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [term]);

  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  const pages = [
    ...navItems,
    { href: "/", label: "Home", description: "The front page" },
    user
      ? { href: "/profile", label: "Your profile", description: "Ratings, activity and settings" }
      : { href: "/login", label: "Sign in", description: "With your DAU Google account" },
  ];

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Search the site"
      overlayClassName="fixed inset-0 z-[70] bg-black/60"
      contentClassName="fixed inset-x-4 top-[12vh] z-[71] mx-auto max-w-xl overflow-hidden rounded-panel border border-border bg-surface shadow-float"
    >
      <div className="flex items-center gap-3 border-b border-hairline px-4">
        <Search className="size-4 shrink-0 text-fg-muted" aria-hidden />
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder="Find a page or a member"
          className="h-13 w-full bg-transparent text-base outline-none placeholder:text-fg-subtle"
        />
      </div>
      <Command.List className="max-h-[min(24rem,60vh)] overflow-y-auto p-1.5">
        <Command.Empty className="px-3 py-8 text-center text-sm text-fg-muted">
          Nothing matches “{query}”. Try a name or a Codeforces handle.
        </Command.Empty>
        {members.length > 0 && (
          <Command.Group heading="Members" className={groupClass}>
            {members.map((m) => (
              // The server already matched these; the query is in the value so the
              // palette's own filter keeps them.
              <Command.Item key={m.id} value={`${term} ${m.name} ${m.id}`} onSelect={() => go(`/profile/${m.id}`)} className={itemClass}>
                <Avatar src={m.avatarUrl} name={m.name} size={28} />
                <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
                {m.codeforcesHandle && <span className="truncate text-fg-muted">{m.codeforcesHandle}</span>}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        <Command.Group heading="Pages" className={groupClass}>
          {pages.map((page) => (
            <Command.Item key={page.href} value={`${page.label} ${page.description}`} onSelect={() => go(page.href)} className={itemClass}>
              <span className="font-medium">{page.label}</span>
              <span className="truncate text-fg-muted">{page.description}</span>
            </Command.Item>
          ))}
        </Command.Group>
        {user?.role === "ROLE_ADMIN" && (
          <Command.Group heading="Admin" className={groupClass}>
            {ADMIN_SECTIONS.map(({ id, label, description, icon: Icon }) => (
              <Command.Item key={id} value={`Admin ${label} ${description}`} onSelect={() => go(adminHref(id))} className={itemClass}>
                <Icon className="size-4 shrink-0 text-fg-muted" aria-hidden />
                <span className="shrink-0 font-medium">{label}</span>
                <span className="truncate text-fg-muted">{description}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
