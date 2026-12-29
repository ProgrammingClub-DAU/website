import Link from "next/link";

import { EVENT_HUES } from "@/lib/hues";
import { formatEventDate, istDate } from "@/lib/utils";
import { EVENT_TYPE_LABELS, type Event } from "@/types/api";

/** The club's year runs July to June: "2026–27". */
function academicYear(eventDate: string): string {
  const date = istDate(eventDate);
  const start = date.getUTCMonth() >= 6 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
  return `${start}–${String(start + 1).slice(2)}`;
}

/** Everything already held, newest first, under the club year it belongs to. */
export function PastEvents({ events }: { events: Event[] }) {
  const years: { year: string; events: Event[] }[] = [];
  for (const event of events) {
    const year = academicYear(event.eventDate);
    const last = years[years.length - 1];
    if (last?.year === year) last.events.push(event);
    else years.push({ year, events: [event] });
  }

  return (
    <div className="space-y-12">
      {years.map(({ year, events: held }) => (
        <section key={year} aria-label={year} className="grid gap-x-10 gap-y-3 lg:grid-cols-[9rem_1fr]">
          <h3 className="pt-3.5 font-heading text-xl font-medium tabular-nums">{year}</h3>
          <ul className="relative pl-7">
            {/* The club's timeline. The line fills as the reader moves down it. */}
            <span aria-hidden className="absolute top-6 bottom-9 left-[5px] w-0.5 bg-surface-3 [mask-image:linear-gradient(#000_calc(100%-2.5rem),transparent)]" />
            <span aria-hidden className="rail-draw absolute top-6 bottom-18 left-[5px] w-0.5 bg-primary" />
            {held.map((event) => (
              <li key={event.id} data-hue={event.eventType ? EVENT_HUES[event.eventType] : undefined} className="group/event relative">
                <span
                  aria-hidden
                  className="absolute top-[1.35rem] -left-7 size-3 rounded-full border-2 border-primary bg-background transition-colors group-hover/event:bg-primary"
                />
                <Link
                  href={`/events/${event.id}`}
                  className="group -mx-3 grid gap-x-6 gap-y-1 rounded-control px-3 py-4 transition-colors hover:bg-surface-2 sm:grid-cols-[7rem_1fr_auto]"
                >
                  <time dateTime={event.eventDate} className="text-sm text-fg-muted sm:pt-0.5">
                    {formatEventDate(event.eventDate, { day: "numeric", month: "short" })}
                  </time>
                  <span className="min-w-0">
                    <span className="block text-base font-semibold text-pretty">{event.title}</span>
                    {event.description && (
                      <span className="mt-0.5 line-clamp-2 max-w-[70ch] text-sm text-fg-muted">{event.description}</span>
                    )}
                  </span>
                  <span className="text-sm text-fg-muted sm:pt-0.5 sm:text-right">
                    {event.eventType && <span className="mr-3 font-semibold text-primary sm:mr-0 sm:block">{EVENT_TYPE_LABELS[event.eventType]}</span>}
                    <span className="sm:block">{event.location}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
