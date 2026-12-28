"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { AddToCalendar } from "@/components/site/add-to-calendar";
import { PlatformMark, type PlatformId } from "@/components/site/platform-mark";
import { Notice } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { formatDuration } from "@/lib/contests";
import { platformName } from "@/lib/platform-names";
import { cn, formatServerTimestamp, serverDate } from "@/lib/utils";
import type { CalendarItemDto } from "@/types/api";

const CLUB = "CLUB";
const MARKS: Record<string, PlatformId> = {
  CODEFORCES: "codeforces",
  LEETCODE: "leetcode",
  CODECHEF: "codechef",
  ATCODER: "atcoder",
};

const sourceOf = (item: CalendarItemDto) => (item.type === "CLUB_EVENT" ? CLUB : (item.platform?.toUpperCase() ?? "OTHER"));
const sourceLabel = (source: string) => (source === CLUB ? "Club event" : platformName(source));

/** What is coming up, grouped by day in India. */
export function CalendarList({ items }: { items: CalendarItemDto[] }) {
  const [source, setSource] = useState("ALL");

  // Only the sources that have something, so no filter leads to an empty list.
  const filters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(sourceOf(item), (counts.get(sourceOf(item)) ?? 0) + 1);
    const found = [...counts].sort(([a], [b]) => Number(b === CLUB) - Number(a === CLUB) || a.localeCompare(b));
    return [
      { value: "ALL", label: "Everything", count: items.length },
      ...found.map(([value, count]) => ({ value, label: value === CLUB ? "Club events" : platformName(value), count })),
    ];
  }, [items]);

  const days = useMemo(() => {
    const byDay = new Map<string, CalendarItemDto[]>();
    for (const item of items) {
      if (source !== "ALL" && sourceOf(item) !== source) continue;
      const day = formatServerTimestamp(item.startsAt, { weekday: "long", day: "numeric", month: "long" });
      byDay.set(day, [...(byDay.get(day) ?? []), item]);
    }
    return [...byDay];
  }, [items, source]);

  if (items.length === 0) {
    return <Notice title="Nothing on the calendar for the next 30 days">New rounds are added as the judges announce them.</Notice>;
  }

  return (
    <>
      <Segmented label="Show" options={filters} value={source} onChange={setSource} />
      <div className="mt-8">
        {days.map(([day, dayItems]) => (
          <section key={day} className="grid gap-x-10 border-t border-hairline py-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
            <h2 className="mb-3 text-body font-bold lg:pt-3">{day}</h2>
            <ul>
              {dayItems.map((item) => (
                <Row key={item.id} item={item} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

function Row({ item }: { item: CalendarItemDto }) {
  const isClub = item.type === "CLUB_EVENT";
  const mark = MARKS[item.platform?.toUpperCase() ?? ""];
  const start = serverDate(item.startsAt);
  const seconds = item.endsAt ? (serverDate(item.endsAt).getTime() - start.getTime()) / 1000 : 0;
  const link = "underline-offset-4 hover:underline";
  return (
    <li className={cn("grid items-center gap-x-5 gap-y-1 rounded-control py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto]", isClub && "bg-primary/8 px-4 sm:-mx-4")}>
      <time dateTime={start.toISOString()} className="text-body font-bold tabular-nums">
        {formatServerTimestamp(item.startsAt, { hour: "numeric", minute: "2-digit" })}
      </time>
      <div className="min-w-0">
        <h3 className="text-body font-semibold">
          {item.url.startsWith("/") ? (
            <Link href={item.url} className={link}>
              {item.title}
            </Link>
          ) : item.url ? (
            <a href={item.url} target="_blank" rel="noopener noreferrer" className={link}>
              {item.title}
            </a>
          ) : (
            item.title
          )}
        </h3>
        <p className="flex items-center gap-1.5 text-meta text-fg-muted">
          {mark && <PlatformMark platform={mark} className="size-3.5" />}
          {sourceLabel(sourceOf(item))}
          {seconds > 0 && seconds < 86400 && `, ${formatDuration(seconds)}`}
        </p>
      </div>
      <AddToCalendar
        eventId={isClub ? item.id.replace("event-", "") : undefined}
        title={item.title}
        compact
        startDateIso={start.toISOString()}
        durationMinutes={seconds > 0 ? Math.round(seconds / 60) : undefined}
      />
    </li>
  );
}
