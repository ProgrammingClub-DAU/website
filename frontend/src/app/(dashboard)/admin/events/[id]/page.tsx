"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, PencilLine } from "lucide-react";

import { Attendance } from "@/components/admin/event/attendance";
import { ExportButtons } from "@/components/admin/event/export-buttons";
import { Podium } from "@/components/admin/event/podium";
import { Rsvps } from "@/components/admin/event/rsvps";
import { EVENT_STATUS, EventSheet } from "@/components/admin/events-tab";
import { AdminBody } from "@/components/admin/ui";
import { PageHeader } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { adminHref } from "@/lib/admin-sections";
import { apiErrorMessage } from "@/lib/api-error";
import { eventsService } from "@/lib/services/events";
import { formatEventDate } from "@/lib/utils";
import type { EventAttendee, EventDetail, EventRegistrationRow } from "@/types/api";

type View = "attendance" | "rsvps" | "winners";

/** Running one event: who came, who said they would, and who won. */
export default function AdminEventPage() {
  const eventId = Number(useParams<{ id: string }>().id);
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [attendees, setAttendees] = useState<EventAttendee[] | null>(null);
  const [rsvps, setRsvps] = useState<EventRegistrationRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("attendance");
  const [editing, setEditing] = useState(false);

  const loadEvent = useCallback(async () => setEvent(await eventsService.getEventDetail(eventId)), [eventId]);
  const loadPeople = useCallback(async () => {
    const [present, registered] = await Promise.all([eventsService.getAttendees(eventId), eventsService.getRegistrations(eventId)]);
    setAttendees(present);
    setRsvps(registered);
  }, [eventId]);

  useEffect(() => {
    Promise.all([loadEvent(), loadPeople()]).catch((err) => setError(apiErrorMessage(err, "Reload the page to try again.")));
  }, [loadEvent, loadPeople]);

  /** After a check-in or a removal. The change itself worked, so a failed re-read is said separately. */
  const refresh = () => loadPeople().catch(() => toast.error("Saved, but the list could not be refreshed. Reload the page."));

  return (
    <>
      <PageHeader
        algorithm="intervals"
        back={{ href: adminHref("events"), label: "Events" }}
        title={event?.title ?? "Event"}
        description={
          event
            ? `${formatEventDate(event.eventDate, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}, ${event.location}`
            : "Loading the event."
        }
        className="md:pt-8 md:pb-10"
        actions={
          event && (
            <>
              <Button asChild variant="ghost">
                <Link href={`/events/${event.id}`}>
                  <ExternalLink aria-hidden /> View page
                </Link>
              </Button>
              <Button variant="outline" onClick={() => setEditing(true)}>
                <PencilLine aria-hidden /> Edit
              </Button>
            </>
          )
        }
      >
        {event && <Pill tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].label}</Pill>}
      </PageHeader>

      <AdminBody>
        {error ? (
          <Notice tone="error" title="The event could not be loaded">
            {error}
          </Notice>
        ) : !event || !attendees || !rsvps ? (
          <>
            <Skeleton className="h-10 w-80 max-w-full" />
            <Skeleton className="h-96" />
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Segmented
                label="Part of the event"
                value={view}
                onChange={setView}
                options={[
                  { value: "attendance", label: "Attendance", count: attendees.length },
                  { value: "rsvps", label: "RSVPs", count: rsvps.length },
                  { value: "winners", label: "Winners" },
                ]}
              />
              <div className="sm:ml-auto">
                <ExportButtons event={event} disabled={attendees.length === 0} />
              </div>
            </div>
            {view === "attendance" && <Attendance event={event} attendees={attendees} rsvps={rsvps} onChanged={refresh} />}
            {view === "rsvps" && <Rsvps event={event} rsvps={rsvps} onChanged={refresh} />}
            {view === "winners" && <Podium event={event} attendees={attendees} onSaved={setEvent} onEdit={() => setEditing(true)} />}
          </>
        )}
      </AdminBody>

      {event && editing && (
        <EventSheet
          event={event}
          onClose={() => setEditing(false)}
          onSaved={async (message) => {
            setEditing(false);
            toast.success(message);
            await loadEvent().catch(() => undefined);
          }}
        />
      )}
    </>
  );
}
