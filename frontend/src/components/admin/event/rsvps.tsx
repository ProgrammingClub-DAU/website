"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, UserCheck } from "lucide-react";

import { SearchInput } from "@/components/admin/ui";
import { pixelBurst } from "@/components/effects/pixel-burst";
import { Button } from "@/components/ui/button";
import { ClubRoleBadge } from "@/components/ui/club-role-badge";
import { Notice } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { eventsService } from "@/lib/services/events";
import { cn, formatServerTimestamp } from "@/lib/utils";
import type { EventDetail, EventRegistrationRow } from "@/types/api";

/** Who said they would come. Checking them in turns the RSVP into attendance. */
export function Rsvps({ event, rsvps, onChanged }: { event: EventDetail; rsvps: EventRegistrationRow[]; onChanged: () => Promise<unknown> }) {
  const [filter, setFilter] = useState("");
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const locked = event.status !== "UPCOMING";

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return rsvps
      .filter((r) => !q || [r.name, r.email, r.phoneNumber].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => Number(a.alreadyAttending) - Number(b.alreadyAttending) || a.name.localeCompare(b.name));
  }, [rsvps, filter]);
  const waiting = shown.filter((r) => !r.alreadyAttending);
  const allPicked = waiting.length > 0 && waiting.every((r) => picked.has(r.userId));

  const checkIn = async (people: { userId: number; name: string }[], from: Element) => {
    setBusy(true);
    try {
      await eventsService.markAttendedFromRsvp(event.id, people.map((p) => p.userId));
      pixelBurst(from, Math.min(90, 26 + people.length * 4));
      toast.success(people.length === 1 ? `${people[0].name} is checked in.` : `${people.length} people are checked in.`);
      setPicked(new Set());
      await onChanged();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not check them in."));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (ids: number[], on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  if (rsvps.length === 0) {
    return <Notice title="No RSVPs yet">Members say they are coming with the button on the event&apos;s page.</Notice>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={filter} onChange={setFilter} label="Name, email or phone" />
        {locked ? (
          <p className="text-meta text-fg-muted sm:ml-auto">Attendance is locked. Reopen the event to check people in.</p>
        ) : (
          <Button
            disabled={busy || picked.size === 0}
            onClick={(e) => checkIn(rsvps.filter((r) => picked.has(r.userId)), e.currentTarget)}
            className="sm:ml-auto"
          >
            <UserCheck aria-hidden /> {busy ? "Saving…" : picked.size === 0 ? "Pick people to check in" : `Check in ${picked.size}`}
          </Button>
        )}
      </div>

      <ul className="rounded-panel border border-border bg-surface">
        {!locked && waiting.length > 0 && (
          <li className="border-b border-hairline px-4 py-2.5">
            <label className="flex w-fit cursor-pointer items-center gap-3 text-meta font-semibold text-fg-muted">
              <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={allPicked} onChange={(e) => toggle(waiting.map((r) => r.userId), e.target.checked)} />
              All {waiting.length} not checked in yet
            </label>
          </li>
        )}
        {shown.map((r) => (
          <li key={r.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 border-hairline px-4 py-3 not-first:border-t", picked.has(r.userId) && "bg-surface-2/60")}>
            {!locked && (
              <input
                type="checkbox"
                aria-label={`Pick ${r.name}`}
                disabled={r.alreadyAttending}
                checked={picked.has(r.userId)}
                onChange={(e) => toggle([r.userId], e.target.checked)}
                className="size-4 accent-[var(--primary)] disabled:opacity-30"
              />
            )}
            <div className="min-w-0 flex-1 basis-52">
              <Link href={`/profile/${r.userId}`} prefetch={false} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">
                {r.name}
              </Link>
              <p className="truncate text-meta text-fg-muted">{r.email}</p>
            </div>
            <p className={cn("w-28 text-meta tabular-nums", !r.phoneNumber && "text-warn")}>{r.phoneNumber ?? "No phone"}</p>
            <div className="w-40 max-md:hidden">
              <ClubRoleBadge clubRole={r.clubRole} />
            </div>
            <p className="w-28 text-meta text-fg-muted max-lg:hidden">{formatServerTimestamp(r.registeredAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }, "")}</p>
            <div className="ml-auto flex w-28 justify-end">
              {r.alreadyAttending ? (
                <span className="flex items-center gap-1.5 text-meta font-semibold text-ok">
                  <Check className="size-4" aria-hidden /> Here
                </span>
              ) : (
                !locked && (
                  <Button variant="outline" size="sm" disabled={busy} onClick={(e) => checkIn([r], e.currentTarget)}>
                    Check in
                  </Button>
                )
              )}
            </div>
          </li>
        ))}
        {shown.length === 0 && <li className="px-4 py-8 text-center text-sm text-fg-muted">Nobody matches.</li>}
      </ul>
    </div>
  );
}
