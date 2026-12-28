"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { Search } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dashboardService } from "@/lib/services/dashboard";
import { cn } from "@/lib/utils";
import type { PublicMember } from "@/types/api";

const TYPING_PAUSE_MS = 250;

/** Find one member by name or handle. Arrow keys and Enter work. */
export function MemberPicker({
  label,
  selectedName,
  onPick,
}: {
  label: string;
  selectedName: string | null;
  onPick: (member: PublicMember) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; members: PublicMember[] } | null>(null);
  const [active, setActive] = useState(0);
  const typed = query.trim();
  const open = typed.length >= 2;
  const members = open && found?.query === typed ? found.members : null;

  useEffect(() => {
    if (typed.length < 2) return;
    let ignore = false;
    const timer = window.setTimeout(async () => {
      const members = await dashboardService
        .getMembers(typed, 0, 8)
        .then((page) => page.content)
        .catch((): PublicMember[] => []);
      if (ignore) return;
      setFound({ query: typed, members });
      setActive(0);
    }, TYPING_PAUSE_MS);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [typed]);

  const pick = (member: PublicMember) => {
    onPick(member);
    setQuery("");
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") setQuery("");
    if (!members?.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + members.length) % members.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(members[active]);
    }
  };

  return (
    <div className="relative space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
        <Input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={members?.length ? `${id}-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={selectedName ?? "Name or handle"}
          className={cn("pl-9", selectedName && "placeholder:text-foreground")}
        />
      </div>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-panel border border-border bg-surface p-1 shadow-float"
        >
          {members === null ? (
            <li className="px-3 py-2 text-sm text-fg-muted">Searching…</li>
          ) : members.length === 0 ? (
            <li className="px-3 py-2 text-sm text-fg-muted">Nobody matches “{typed}”.</li>
          ) : (
            members.map((member, i) => (
              <li
                key={member.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                // mousedown, so the pick lands before the field loses focus.
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(member);
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-control px-3 py-2 text-sm",
                  i === active && "bg-surface-3"
                )}
              >
                <Avatar src={member.avatarUrl} name={member.name} size={28} />
                <span className="min-w-0 flex-1 truncate font-semibold">{member.name}</span>
                <span className="shrink-0 text-meta text-fg-muted">{member.codeforcesHandle}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
