/**
 * One event's public page.
 *
 * Server-rendered and readable signed out, like the rest of the site. What it
 * shows of the results is decided by the server, not here: the contest link, the
 * podium and the turnout each arrive only once an admin has published them, so
 * this page renders whatever it was given and never has to ask whether it is
 * allowed to.
 */

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { CountUp } from "@/components/effects/count-up";
import { AddToCalendar } from "@/components/site/add-to-calendar";
import { EventCountdown } from "@/components/site/event-countdown";
import { Podium } from "@/components/site/leaderboard/podium";
import { PhotoGrid } from "@/components/site/photo-grid";
import { PageHeader, Section, SectionHeader } from "@/components/site/primitives";
import { RegistrationButton } from "@/components/site/registration-button";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/pill";
import { EVENT_HUES } from "@/lib/hues";
import { getPublicEventDetail } from "@/lib/public-data";
import { cn, formatEventDate, istDate } from "@/lib/utils";
import { EVENT_TYPE_LABELS, WINNER_CATEGORY_LABELS } from "@/types/api";
import type { EventDetail, EventWinner, WinnerCategory } from "@/types/api";

export const dynamic = "force-dynamic";

async function loadEvent(id: string): Promise<EventDetail | null> {
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) return null;

  // Null only when the backend says there is no such event. Any other failure
  // throws to the error page (with a retry) rather than claiming the event does
  // not exist; with a cached copy it never gets that far.
  return getPublicEventDetail(numeric);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const event = await loadEvent((await params).id);
  if (!event) return { title: "Event not found" };

  return {
    title: event.title,
    description: event.description ?? `${event.title} at ${event.location}.`,
  };
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const event = await loadEvent((await params).id);
  if (!event) notFound();

  const winners = [...event.winners].sort((a, b) => a.position - b.position);
  // One podium per division: the club gives 1st years and 2nd year onwards
  // separate prizes. A placing recorded before divisions existed is overall.
  const podiums = (["OVERALL", "FIRST_YEAR", "SECOND_YEAR_ONWARDS"] as WinnerCategory[])
    .map((category) => ({ category, winners: winners.filter((w) => (w.category ?? "OVERALL") === category) }))
    .filter((p) => p.winners.length > 0);
  const isUpcoming = event.status === "UPCOMING";

  const facts = [
    { label: "Date", value: formatEventDate(event.eventDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) },
    { label: "Time", value: `${formatEventDate(event.eventDate, { hour: "numeric", minute: "2-digit" })} IST` },
    { label: "Venue", value: event.location },
    ...(event.attendeeCount !== null ? [{ label: "Attended", value: <CountUp value={event.attendeeCount} /> }] : []),
  ];

  return (
    <div data-hue={event.eventType ? EVENT_HUES[event.eventType] : undefined}>
      <PageHeader
        algorithm="life"
        back={{ href: "/events", label: "Events" }}
        title={event.title}
        description={event.description && <span className="whitespace-pre-line">{event.description}</span>}
      >
        {(event.eventType || event.status === "CANCELLED") && (
          <div className="flex gap-2">
            {event.status === "CANCELLED" && <Pill tone="bad">Cancelled</Pill>}
            {event.eventType && <Pill tone="primary">{EVENT_TYPE_LABELS[event.eventType]}</Pill>}
          </div>
        )}
      </PageHeader>

      <Section>
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6 pb-2">
          <dl className="flex flex-wrap gap-x-12 gap-y-4">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-meta text-fg-muted">{fact.label}</dt>
                <dd className="mt-0.5 text-body font-semibold">{fact.value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            {event.clubContestId != null && (
              <Button asChild>
                <Link href={`/contests/${event.clubContestId}`}>See the ranklist</Link>
              </Button>
            )}
            {event.codeforcesContestUrl && (
              <Button asChild variant="outline">
                <a href={event.codeforcesContestUrl} target="_blank" rel="noopener noreferrer">
                  Open on Codeforces <ExternalLink aria-hidden />
                </a>
              </Button>
            )}
          </div>
        </div>
      </Section>

      {isUpcoming && (
        <Section className="pt-8">
          <EventCountdown startsAt={istDate(event.eventDate).toISOString()}>
            <RegistrationButton eventId={event.id} />
            <AddToCalendar
              eventId={event.id}
              title={event.title}
              description={event.description}
              location={event.location}
              startDateIso={istDate(event.eventDate).toISOString()}
            />
          </EventCountdown>
        </Section>
      )}

      {event.coverImageUrl && (
        <Section className="pt-8">
          <div className="relative aspect-[21/9] w-full overflow-hidden rounded-panel bg-surface-2">
            <Image src={event.coverImageUrl} alt="" fill sizes="(min-width: 1280px) 1240px, 100vw" className="object-cover" priority />
          </div>
        </Section>
      )}

      {podiums.length > 0 && (
        <Section className="pt-14">
          <SectionHeader title="Winners" />
          <div className={cn("mt-8 grid items-end gap-x-10 gap-y-12", podiums.length > 1 && "lg:grid-cols-2")}>
            {podiums.map(({ category, winners: placed }) => (
              <div key={category} className={cn(podiums.length === 3 && "lg:first:col-span-2")}>
                {(podiums.length > 1 || category !== "OVERALL") && (
                  <h3 className="mb-2 text-center text-lead font-semibold">{WINNER_CATEGORY_LABELS[category]}</h3>
                )}
                {/* Steps are for places one, two and three. Anything else recorded is a list. */}
                {placed.length <= 3 && placed.every((w, i) => w.position === i + 1) ? (
                  <Podium
                    label={`Winners, ${WINNER_CATEGORY_LABELS[category]}`}
                    places={placed.map((w) => ({
                      id: w.userId,
                      name: w.name,
                      avatarUrl: w.avatarUrl,
                      handle: w.codeforcesHandle,
                      value: null,
                      detail: null,
                    }))}
                  />
                ) : (
                  <ol className="mx-auto max-w-xl divide-y divide-hairline border-y border-hairline">
                    {placed.map((winner) => (
                      <WinnerRow key={winner.userId} winner={winner} />
                    ))}
                  </ol>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {event.photos.length > 0 && (
        <Section className="pt-14">
          <SectionHeader title="Photos" />
          <div className="mt-6">
            <PhotoGrid
              photos={event.photos.map((photo) => ({
                id: photo.id,
                imageUrl: photo.imageUrl,
                caption: photo.caption,
                title: event.title,
                meta: formatEventDate(event.eventDate),
              }))}
            />
          </div>
        </Section>
      )}
    </div>
  );
}

/** A placing, linking to the member rather than just naming them. */
function WinnerRow({ winner }: { winner: EventWinner }) {
  return (
    <li>
      <Link
        href={`/profile/${winner.userId}`}
        className="flex items-center gap-3.5 rounded-control py-3 transition-colors hover:bg-surface-2"
      >
        <span className="w-7 text-center font-heading text-xl font-medium tabular-nums">{winner.position}</span>
        <Avatar src={winner.avatarUrl} name={winner.name} size={40} />
        <span className="min-w-0">
          <span className="block truncate text-body font-semibold">{winner.name}</span>
          {winner.codeforcesHandle && (
            <span className="block truncate text-meta text-fg-muted">{winner.codeforcesHandle}</span>
          )}
        </span>
      </Link>
    </li>
  );
}
