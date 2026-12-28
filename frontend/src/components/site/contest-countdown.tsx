"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { DotDigits } from "@/components/effects/dot-digits";
import { Button } from "@/components/ui/button";
import { platformName } from "@/lib/platform-names";
import { cn, formatServerTimestamp, serverDate } from "@/lib/utils";
import type { CalendarItemDto } from "@/types/api";

const UNITS = [
  { label: "days", size: 86_400, wrap: Infinity },
  { label: "hours", size: 3_600, wrap: 24 },
  { label: "minutes", size: 60, wrap: 60 },
  { label: "seconds", size: 1, wrap: 60 },
];

/** The time now, every second. Null on the server, whose idea of now is minutes old
 *  by the time the page is seen. */
export function useSeconds(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** Seconds left, on a dot-matrix display. Keeps its place while there is no time yet. */
export function Clock({ left, isOn = false }: { left: number | null; isOn?: boolean }) {
  const units = left !== null && left < 86_400 ? UNITS.slice(1) : UNITS;
  return (
    <div role="timer" aria-live="off" className="flex gap-4 sm:gap-9">
      {units.map((unit) => {
        const value = left === null ? 0 : Math.floor(left / unit.size) % unit.wrap;
        return (
          <div key={unit.label} className={cn("text-center transition-opacity", left === null && "opacity-0")}>
            <DotDigits
              text={String(value).padStart(2, "0")}
              className={cn("w-[clamp(3.4rem,7vw,6rem)]", isOn ? "text-ok" : "text-medal")}
            />
            <p className="mt-2.5 text-xs text-fg-muted">
              <span className="sr-only">{value} </span>
              {unit.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}

/**
 * The next round, and a clock running down to it. While a round is on it counts to
 * the end instead, and afterwards it moves on to the one after.
 */
export function ContestCountdown({ items, className }: { items: CalendarItemDto[]; className?: string }) {
  const now = useSeconds();

  const ordered = [...items].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const item = now === null ? ordered[0] : ordered.find((i) => serverDate(i.endsAt).getTime() > now);
  if (!item) return null;

  const isClub = item.type === "CLUB_EVENT";
  const starts = serverDate(item.startsAt).getTime();
  const isOn = now !== null && starts <= now;
  const left = now === null ? null : Math.max(0, Math.floor(((isOn ? serverDate(item.endsAt).getTime() : starts) - now) / 1000));

  return (
    <div
      className={cn(
        "countdown relative isolate grid items-center gap-x-12 gap-y-7 overflow-hidden rounded-panel border border-border bg-surface p-6 md:grid-cols-[minmax(0,1fr)_auto] md:p-8",
        className
      )}
    >
      <div className="min-w-0">
        <p className={cn("text-sm font-semibold", isOn ? "text-ok" : "text-fg-muted")}>
          {isOn ? "On now" : "Next up"}, {isClub ? "a club event" : `on ${platformName(item.platform)}`}
        </p>
        <p className="mt-1.5 font-heading text-2xl leading-tight font-medium tracking-[-0.02em] text-balance md:text-3xl">{item.title}</p>
        <p className="mt-1.5 text-sm text-fg-muted">
          {formatServerTimestamp(item.startsAt, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })} IST
        </p>
        <Button asChild variant="outline" size="sm" className="mt-5">
          {isClub ? (
            <Link href={`/events/${item.id.replace("event-", "")}`}>See the event</Link>
          ) : (
            <a href={item.url} target="_blank" rel="noopener noreferrer">
              Open the round
              <span className="sr-only">, in a new tab</span>
            </a>
          )}
        </Button>
      </div>
      <Clock left={left} isOn={isOn} />
    </div>
  );
}
