"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Panel } from "@/components/admin/ui";
import { pixelBurst } from "@/components/effects/pixel-burst";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { eventsService } from "@/lib/services/events";
import { cn } from "@/lib/utils";
import { WINNER_CATEGORY_LABELS, type EventAttendee, type EventDetail, type WinnerCategory } from "@/types/api";

/** The club gives each year its own prizes. Overall is for events without year-wise ones. */
const PODIUMS: WinnerCategory[] = ["FIRST_YEAR", "SECOND_YEAR_ONWARDS", "OVERALL"];
/** Left to right as they stand: second, first, third. */
const STEPS = [
  { place: 2, label: "2nd", block: "h-14" },
  { place: 1, label: "1st", block: "h-20" },
  { place: 3, label: "3rd", block: "h-9" },
];

type Picks = Record<string, number>;
const slot = (category: WinnerCategory, place: number) => `${category}:${place}`;
const picksFrom = (event: EventDetail): Picks =>
  Object.fromEntries(event.winners.map((w) => [slot(w.category ?? "OVERALL", w.position), w.userId]));

/**
 * Winners are picked from the people who were checked in, not typed. That links
 * each to a profile, and nobody who was not there can be announced.
 */
export function Podium({ event, attendees, onSaved, onEdit }: { event: EventDetail; attendees: EventAttendee[]; onSaved: (event: EventDetail) => void; onEdit: () => void }) {
  const saved = useMemo(() => picksFrom(event), [event]);
  const [picks, setPicks] = useState(saved);
  const [busy, setBusy] = useState(false);

  if (attendees.length === 0) return <Notice title="Check people in first">Winners are chosen from the people who attended.</Notice>;

  const pick = (key: string, userId: string) =>
    setPicks((all) => {
      const next = { ...all };
      if (userId) next[key] = Number(userId);
      else delete next[key];
      return next;
    });
  const changed = PODIUMS.some((c) => STEPS.some(({ place }) => picks[slot(c, place)] !== saved[slot(c, place)]));

  const save = async (from: Element) => {
    setBusy(true);
    try {
      const winners = PODIUMS.flatMap((category) =>
        [1, 2, 3].filter((place) => picks[slot(category, place)]).map((position) => ({ category, position, userId: picks[slot(category, position)] }))
      );
      onSaved(await eventsService.setWinners(event.id, winners));
      if (winners.length > 0) pixelBurst(from, 80);
      toast.success(winners.length === 0 ? "The winners were cleared." : event.showWinners ? "Winners saved. They are on the event page." : "Winners saved. They are hidden until you announce them.");
    } catch (err) {
      // The server names the rule that was broken: a place given twice, or
      // somebody who was not checked in.
      toast.error(apiErrorMessage(err, "Could not save the winners."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title={event.showWinners ? "Winners are on the event page" : "Winners are hidden from the site"}
      description={
        <>
          {event.showWinners ? "Changes show there as soon as you save." : "Record them here, then announce them with the switch in Edit."} Each year lists its own
          members, and anyone who has not set their year.
          {event.clubContestId != null && (
            <>
              {" "}
              The{" "}
              <Link href={`/contests/${event.clubContestId}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                ranklist
              </Link>{" "}
              shows the top three of each year.
            </>
          )}
        </>
      }
      action={
        !event.showWinners && (
          <Button variant="outline" size="sm" onClick={onEdit}>
            Announce them
          </Button>
        )
      }
    >
      <div className="grid gap-x-8 gap-y-10 pt-2 xl:grid-cols-3">
        {PODIUMS.map((category) => {
          const eligible = attendees.filter((a) => category === "OVERALL" || a.academicYear == null || a.academicYear === category);
          return (
            <fieldset key={category}>
              <legend className="mb-4 text-sm font-semibold">
                {WINNER_CATEGORY_LABELS[category]}
                {category === "OVERALL" && <span className="font-normal text-fg-muted">, when there are no prizes by year</span>}
              </legend>
              <div className="grid grid-cols-3 items-end gap-2">
                {STEPS.map(({ place, block }) => {
                  const key = slot(category, place);
                  const winner = attendees.find((a) => a.userId === picks[key]);
                  return (
                    <div key={place} className="min-w-0 text-center">
                      {winner ? (
                        <Avatar src={winner.avatarUrl} name={winner.name} size={place === 1 ? 52 : 42} className={cn("mx-auto animate-in duration-300 zoom-in-50", place === 1 && "ring-2 ring-medal")} />
                      ) : (
                        <span aria-hidden className="mx-auto block size-10 rounded-full border border-dashed border-input" />
                      )}
                      <div className={cn("mt-2 grid place-items-center rounded-t-control border border-b-0 border-border bg-surface-2 font-heading font-medium", block, place === 1 ? "text-2xl text-medal" : "text-lg text-fg-muted")}>
                        {place}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-2 border-t border-border pt-4">
                {[...STEPS].sort((a, b) => a.place - b.place).map(({ place, label }) => (
                  <label key={place} className="flex items-center gap-3 text-meta text-fg-muted">
                    <span className="w-7 shrink-0">{label}</span>
                    <Select
                      aria-label={`${WINNER_CATEGORY_LABELS[category]}, ${label} place`}
                      value={picks[slot(category, place)] ?? ""}
                      onChange={(e) => pick(slot(category, place), e.target.value)}
                      className="h-9"
                    >
                      <option value="">Nobody</option>
                      {eligible.map((a) => (
                        <option key={a.userId} value={a.userId}>
                          {a.name}
                          {a.codeforcesHandle && ` (${a.codeforcesHandle})`}
                          {a.academicYear == null && ", year not set"}
                        </option>
                      ))}
                    </Select>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      <div className="mt-6 flex items-center justify-end gap-4 border-t border-hairline pt-5">
        {changed && <p className="text-meta text-fg-muted">Not saved yet</p>}
        <Button disabled={busy || !changed} onClick={(e) => save(e.currentTarget)}>
          {busy ? "Saving…" : "Save winners"}
        </Button>
      </div>
    </Panel>
  );
}
