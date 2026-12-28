"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Search, UserCheck, UserMinus } from "lucide-react";

import { Panel, SearchInput, useConfirm, usePaging } from "@/components/admin/ui";
import { DotDigits } from "@/components/effects/dot-digits";
import { pixelBurst } from "@/components/effects/pixel-burst";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ClubRoleBadge } from "@/components/ui/club-role-badge";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { rankColor, ratingToRank } from "@/lib/cf-ranks";
import { eventsService } from "@/lib/services/events";
import { cn, formatServerTimestamp } from "@/lib/utils";
import type { EventAttendee, EventDetail, EventRegistrationRow, UserLookup } from "@/types/api";

/** The desk at the door: find somebody, check them in, see the count go up. */
export function Attendance({ event, attendees, rsvps, onChanged }: { event: EventDetail; attendees: EventAttendee[]; rsvps: EventRegistrationRow[]; onChanged: () => Promise<unknown> }) {
  const [filter, setFilter] = useState("");
  const [confirm, confirmDialog] = useConfirm();

  const remove = (a: EventAttendee) =>
    confirm({
      title: `Take ${a.name} off the list?`,
      description: "They will not be counted as having attended. You can check them in again.",
      confirmLabel: "Take off the list",
      failure: "Could not take them off the list.",
      run: async () => {
        await eventsService.removeAttendee(event.id, a.userId);
        toast.success(`${a.name} is off the list.`);
        await onChanged();
      },
    });

  const matching = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? attendees.filter((a) => [a.name, a.email, a.codeforcesHandle, a.leetcodeHandle].some((v) => v?.toLowerCase().includes(q))) : attendees;
  }, [attendees, filter]);
  const { shown, pager } = usePaging(matching, 25, filter);
  const coming = rsvps.filter((r) => !r.alreadyAttending).length;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[24rem_minmax(0,1fr)]">
      <div className="space-y-6 xl:sticky xl:top-6">
        <div className="countdown relative isolate flex items-end justify-between gap-6 overflow-hidden rounded-panel border border-border bg-surface p-6">
          <div>
            <h2 className="font-heading text-lg font-medium">Checked in</h2>
            <p className="mt-1 text-meta text-fg-muted">{coming > 0 ? (event.status === "UPCOMING" ? `${coming} more said they would come` : `${coming} with an RSVP did not come`) : rsvps.length > 0 ? "Everyone who said they would come is here" : "Nobody sent an RSVP"}</p>
          </div>
          <p>
            <span className="sr-only">{attendees.length}</span>
            <DotDigits text={String(attendees.length).padStart(3, "0")} className="w-32 text-medal" />
          </p>
        </div>
        {event.status === "UPCOMING" ? (
          <CheckIn event={event} attendees={attendees} onChanged={onChanged} />
        ) : (
          <Panel title="Check-in is closed">
            <p className="text-sm text-fg-muted">This event is not listed as upcoming, so nobody can be added. Reopen it from the events list first.</p>
          </Panel>
        )}
      </div>

      <div className="space-y-4">
        {attendees.length === 0 ? (
          <Notice title="Nobody is checked in yet">Find members by their student ID, email or name, or check in the people who sent an RSVP.</Notice>
        ) : (
          <>
            <SearchInput value={filter} onChange={setFilter} label="Find in the list" />
            {matching.length === 0 ? (
              <Notice title="Nobody on the list matches" />
            ) : (
              <ul className="rounded-panel border border-border bg-surface">
                {shown.map((a) => (
                  <li key={a.userId} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-hairline px-4 py-3 not-first:border-t md:flex-nowrap">
                    <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                      <Avatar src={a.avatarUrl} name={a.name} size={36} />
                      <div className="min-w-0">
                        <Link href={`/profile/${a.userId}`} prefetch={false} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">
                          {a.name}
                        </Link>
                        <p className="truncate text-meta text-fg-muted">{a.email}</p>
                      </div>
                    </div>
                    <p className={cn("w-28 text-meta tabular-nums", !a.phoneNumber && "text-warn")}>{a.phoneNumber ?? "No phone"}</p>
                    <p className="w-40 truncate text-meta">
                      {a.codeforcesHandle ? (
                        <>
                          {a.codeforcesHandle}{" "}
                          {a.cfRating !== null && (
                            <span className="font-semibold tabular-nums" style={{ color: rankColor(ratingToRank(a.cfRating)) }}>
                              {a.cfRating}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-fg-subtle">No Codeforces</span>
                      )}
                    </p>
                    <p className="w-16 text-meta text-fg-muted tabular-nums">{formatServerTimestamp(a.addedAt, { hour: "numeric", minute: "2-digit" }, "")}</p>
                    <Button variant="ghost" size="icon-sm" aria-label={`Take ${a.name} off the list`} title="Take off the list" onClick={() => remove(a)} className="hover:text-bad max-md:ml-auto">
                      <UserMinus aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {pager}
          </>
        )}
      </div>
      {confirmDialog}
    </div>
  );
}

/**
 * Search as you type, by what is on a student card. With one match, Enter checks
 * them in and the box is ready for the next person. With several, the admin picks,
 * rather than the page guessing and marking the wrong one present.
 */
function CheckIn({ event, attendees, onChanged }: { event: EventDetail; attendees: EventAttendee[]; onChanged: () => Promise<unknown> }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ term: string; matches: UserLookup[]; error?: string } | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) return;
    let ignore = false;
    const timer = window.setTimeout(() => {
      eventsService
        .lookupMembers(term)
        .then((matches) => !ignore && setResult({ term, matches }))
        .catch((err) => !ignore && setResult({ term, matches: [], error: apiErrorMessage(err, "Could not search. Try again.") }));
    }, 300);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [term]);

  const found = term.length >= 2 && result?.term === term ? result : null;
  const isIn = (id: number) => attendees.some((a) => a.userId === id);

  const checkIn = async (member: UserLookup, from: Element | null) => {
    if (adding !== null || isIn(member.id)) return;
    setAdding(member.id);
    try {
      await eventsService.addAttendee(event.id, member.id);
      pixelBurst(from, 30);
      toast.success(`${member.name} is checked in.`);
      setQuery("");
      input.current?.focus();
      await onChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, `Could not check in ${member.name}.`));
    } finally {
      setAdding(null);
    }
  };

  return (
    <Panel title="Check someone in" description="By student ID, email or name. The ID is the part before @ in a DAU address.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (found?.matches.length === 1) void checkIn(found.matches[0], input.current);
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
        <Input
          ref={input}
          type="search"
          autoFocus
          autoComplete="off"
          aria-label="Student ID, email or name"
          placeholder="202401226"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-12 pl-9 text-base"
        />
      </form>

      <div aria-live="polite" className="mt-3">
        {term.length >= 2 && !found && <p className="py-2 text-meta text-fg-muted">Searching…</p>}
        {found?.error && <p className="py-2 text-meta text-bad">{found.error}</p>}
        {found && !found.error && found.matches.length === 0 && <p className="py-2 text-meta text-fg-muted">No member matches “{term}”. They need an account on the site first.</p>}
        {found && found.matches.length > 0 && (
          <ul className="-mx-2">
            {found.matches.map((m) => {
              const already = isIn(m.id);
              return (
                <li key={m.id} className="flex items-center gap-3 rounded-control px-2 py-2.5 hover:bg-surface-2">
                  <Avatar src={m.avatarUrl} name={m.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{m.name}</p>
                    <p className="truncate text-meta text-fg-muted">{m.email}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta">
                      <ClubRoleBadge clubRole={m.clubRole} />
                      {m.batchYear && <span className="text-fg-muted">Batch {m.batchYear}</span>}
                      {!m.phoneNumber && <span className="text-warn">No phone</span>}
                    </div>
                  </div>
                  {already ? (
                    <span className="flex items-center gap-1.5 text-meta font-semibold text-ok">
                      <Check className="size-4" aria-hidden /> Here
                    </span>
                  ) : (
                    <Button size="sm" disabled={adding !== null} onClick={(e) => checkIn(m, e.currentTarget)}>
                      <UserCheck aria-hidden /> {adding === m.id ? "Saving…" : "Check in"}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {found?.matches.length === 1 && !isIn(found.matches[0].id) && <p className="mt-1 text-meta text-fg-subtle">Or press Enter.</p>}
      </div>
    </Panel>
  );
}
