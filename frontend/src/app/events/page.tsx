import type { Metadata } from "next";
import Link from "next/link";

import { PastEvents } from "@/components/site/events-list";
import { PageHeader, Section, SectionHeader } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { EVENT_HUES } from "@/lib/hues";
import { getPublicCompletedEvents, getPublicUpcomingEvents } from "@/lib/public-data";
import { cn, formatEventDate } from "@/lib/utils";
import { EVENT_TYPE_LABELS, type Event } from "@/types/api";

// Live, so not baked at build time. The data is cached for 60 seconds
// (lib/public-data.ts), so a visit does not wait on the backend.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Contests and lectures run by the Programming Club @ DAU, with results and photos, plus what is coming next.",
};

export default async function EventsPage() {
  const [upcomingResult, completedResult] = await Promise.allSettled([
    getPublicUpcomingEvents(),
    getPublicCompletedEvents(),
  ]);
  const upcoming = upcomingResult.status === "fulfilled" ? upcomingResult.value : null;
  const completed = completedResult.status === "fulfilled" ? completedResult.value : null;

  return (
    <>
      <PageHeader
        algorithm="life"
        title="Events"
        description="Club contests and lectures: what is next, and results and photos from the ones already held."
      />

      <Section>
        {upcoming === null ? (
          <Notice tone="error" title="Could not load upcoming events">
            The server may be waking up. Reload in a few seconds.
          </Notice>
        ) : upcoming.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-panel bg-ground p-6 md:p-8">
            <div>
              <h2 className="text-lead font-semibold">No club event is scheduled right now</h2>
              <p className="mt-1 max-w-[56ch] text-body text-fg-muted">
                New ones are announced here first. Until then, the calendar lists every round on Codeforces, LeetCode,
                CodeChef and AtCoder.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/calendar">Open the calendar</Link>
            </Button>
          </div>
        ) : (
          <ul className="space-y-4">
            {upcoming.map((event, i) => (
              <UpcomingEvent key={event.id} event={event} next={i === 0} />
            ))}
          </ul>
        )}
      </Section>

      <Section className="reveal pt-16">
        <SectionHeader title="Past events" />
        <div className="mt-6">
          {completed === null ? (
            <Notice tone="error" title="Could not load past events">
              The server may be waking up. Reload in a few seconds.
            </Notice>
          ) : completed.length === 0 ? (
            <Notice title="No past events yet">Results and photos appear here once an event is over.</Notice>
          ) : (
            <PastEvents events={completed} />
          )}
        </div>
      </Section>
    </>
  );
}

/** The next event stands out; the ones after it stay quieter. */
function UpcomingEvent({ event, next }: { event: Event; next: boolean }) {
  return (
    <li
      data-hue={event.eventType ? EVENT_HUES[event.eventType] : undefined}
      className={cn(
        "relative grid gap-x-8 gap-y-4 rounded-panel p-6 sm:grid-cols-[auto_1fr_auto] sm:items-center md:px-8",
        next ? "bg-feature text-on-feature md:py-8" : "bg-ground"
      )}
    >
      <time dateTime={event.eventDate} className="flex items-baseline gap-2 sm:block sm:w-20">
        <span className="font-heading text-5xl leading-none font-medium tabular-nums">
          {formatEventDate(event.eventDate, { day: "numeric" })}
        </span>
        <span className="text-body font-semibold sm:mt-1 sm:block">
          {formatEventDate(event.eventDate, { month: "long" })}
        </span>
      </time>
      <div className="min-w-0">
        <h2 className="font-heading text-2xl leading-tight font-medium tracking-[-0.01em] text-pretty">{event.title}</h2>
        <p className="mt-1.5 text-body">
          {formatEventDate(event.eventDate, { weekday: "long", hour: "numeric", minute: "2-digit" })} at {event.location}
          {event.eventType && `. ${EVENT_TYPE_LABELS[event.eventType]}.`}
        </p>
        {event.description && <p className="mt-2 line-clamp-2 max-w-[64ch] text-sm">{event.description}</p>}
      </div>
      <Link
        href={`/events/${event.id}`}
        className={cn(
          "inline-flex h-11 w-fit items-center rounded-control px-5 text-sm font-semibold after:absolute after:inset-0 after:rounded-panel",
          next ? "bg-action text-on-action" : "border border-input"
        )}
      >
        Details and RSVP
      </Link>
    </li>
  );
}
