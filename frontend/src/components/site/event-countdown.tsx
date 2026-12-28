"use client";

import type { ReactNode } from "react";

import { Clock, useSeconds } from "@/components/site/contest-countdown";

/** How long is left until an event, beside what a visitor can do about it. */
export function EventCountdown({ startsAt, children }: { startsAt: string; children: ReactNode }) {
  const now = useSeconds();
  const left = now === null ? null : Math.floor((new Date(startsAt).getTime() - now) / 1000);

  return (
    <div className="countdown relative isolate flex flex-wrap items-center justify-between gap-x-12 gap-y-8 overflow-hidden rounded-panel border border-border bg-surface p-6 md:p-8">
      <div className="space-y-5">
        <h2 className="font-heading text-2xl leading-tight font-medium tracking-[-0.02em]">
          {left !== null && left <= 0 ? "It has started" : "Starts in"}
        </h2>
        {children}
      </div>
      {(left === null || left > 0) && <Clock left={left} />}
    </div>
  );
}
