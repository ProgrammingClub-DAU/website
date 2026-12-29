"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, CalendarDays, CheckCircle2, ExternalLink, PencilLine, Plus, RotateCcw, Trash2, UserCheck } from "lucide-react";

import { AdminBody, AdminHeader, FormSheet, ImageInput, RowMenu, SearchInput, Toggle, useConfirm, usePaging } from "@/components/admin/ui";
import { SpotlightList } from "@/components/effects/spotlight";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill, type Tone } from "@/components/ui/pill";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { useArrival } from "@/hooks/use-arrival";
import { apiErrorMessage } from "@/lib/api-error";
import { EVENT_HUES } from "@/lib/hues";
import { eventsService, type EventRequest } from "@/lib/services/events";
import { formatEventDate, istDate } from "@/lib/utils";
import { EVENT_TYPE_LABELS, type Event, type EventStatus, type EventType } from "@/types/api";

export const EVENT_STATUS: Record<EventStatus, { label: string; tone: Tone }> = {
  UPCOMING: { label: "Upcoming", tone: "ok" },
  COMPLETED: { label: "Completed", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "bad" },
};

interface EventForm {
  title: string;
  description: string;
  eventDate: string;
  location: string;
  coverImageUrl: string;
  eventType: EventType | "";
  codeforcesContestUrl: string;
  showContestLink: boolean;
  showWinners: boolean;
  showAttendeeCount: boolean;
}

/** Nothing is public until somebody turns it on. */
const EMPTY: EventForm = {
  title: "",
  description: "",
  eventDate: "",
  location: "",
  coverImageUrl: "",
  eventType: "",
  codeforcesContestUrl: "",
  showContestLink: false,
  showWinners: false,
  showAttendeeCount: false,
};

const formFrom = (event: Event): EventForm => ({
  title: event.title,
  description: event.description ?? "",
  eventDate: event.eventDate?.slice(0, 16) ?? "",
  location: event.location,
  coverImageUrl: event.coverImageUrl ?? "",
  eventType: event.eventType ?? "",
  codeforcesContestUrl: event.codeforcesContestUrl ?? "",
  showContestLink: event.showContestLink,
  showWinners: event.showWinners,
  showAttendeeCount: event.showAttendeeCount,
});

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "a, b and c" */
const listed = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

type Show = "UPCOMING" | "COMPLETED" | "CANCELLED";

export function EventsTab() {
  const router = useRouter();
  const [events, setEvents] = useState<Event[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState<Show>("UPCOMING");
  const [search, setSearch] = useState("");
  /** The event in the form, "new" for one being planned, null when it is shut. */
  const [editing, setEditing] = useState<Event | "new" | null>(null);
  const [now] = useState(() => Date.now());
  const [confirm, confirmDialog] = useConfirm();
  useArrival("new", () => setEditing("new"));

  const load = useCallback(async () => {
    try {
      setEvents(await eventsService.getAllAdmin());
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Reload the page to try again."));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const complete = (event: Event) =>
    confirm({
      title: `Close ${event.title}?`,
      description: "It moves to past events and its attendance is locked. You can reopen it if something was missed.",
      confirmLabel: "Mark as completed",
      danger: false,
      failure: "Could not close the event.",
      run: async () => {
        await eventsService.markCompleted(event.id);
        toast.success(`${event.title} is completed.`);
        await load();
      },
    });

  const cancel = (event: Event) =>
    confirm({
      title: `Cancel ${event.title}?`,
      description: "It stays on record as cancelled. You can reopen it later.",
      confirmLabel: "Cancel the event",
      failure: "Could not cancel the event.",
      run: async () => {
        await eventsService.cancel(event.id);
        toast.success(`${event.title} is cancelled.`);
        await load();
      },
    });

  /** Says what stays public, rather than switching it off without being asked. */
  const reopen = (event: Event) => {
    const published = [
      event.showContestLink && "its contest link",
      event.showWinners && "its winners",
      event.showAttendeeCount && "how many attended",
    ].filter((v): v is string => Boolean(v));
    confirm({
      title: `Reopen ${event.title}?`,
      description:
        published.length > 0
          ? `The event page still shows ${listed(published)}, and will go on showing that for an event listed as upcoming. Edit the event to hide it.`
          : "It goes back to upcoming, and its attendance can be changed again.",
      confirmLabel: "Reopen",
      danger: false,
      failure: "Could not reopen the event.",
      run: async () => {
        await eventsService.reopen(event.id);
        toast.success(`${event.title} is open again.`);
        await load();
      },
    });
  };

  /** Finds out what the event carries first, so the question can say what is lost. */
  const remove = async (event: Event) => {
    try {
      const detail = await eventsService.getEventDetail(event.id);
      const attendees = detail.attendeeCount ?? 0;
      const records = [
        attendees > 0 && plural(attendees, "attendance record"),
        detail.photos.length > 0 && plural(detail.photos.length, "photo"),
        detail.winners.length > 0 && plural(detail.winners.length, "winner"),
      ].filter((v): v is string => Boolean(v));
      confirm({
        title: `Delete ${event.title}?`,
        description:
          records.length > 0
            ? `This also deletes ${listed(records)}, and takes the photos out of the gallery. It cannot be undone. To keep the record, cancel the event instead.`
            : "Nothing is recorded for it yet. This cannot be undone.",
        confirmText: records.length > 0 ? event.title : undefined,
        confirmLabel: "Delete event",
        failure: "Could not delete the event.",
        run: async () => {
          // Forced only once the records have been listed and the name typed. If more
          // were added since, the server refuses and says so.
          await eventsService.deleteEvent(event.id, records.length > 0);
          toast.success(`${event.title} was deleted.`);
          await load();
        },
      });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not read the event to delete it."));
    }
  };

  const matching = useMemo(() => {
    const q = search.trim().toLowerCase();
    const order = show === "UPCOMING" ? 1 : -1;
    return (events ?? [])
      .filter((e) => e.status === show && (!q || `${e.title} ${e.location}`.toLowerCase().includes(q)))
      .sort((a, b) => order * a.eventDate.localeCompare(b.eventDate));
  }, [events, show, search]);
  const { shown, pager } = usePaging(matching, 12, `${show}|${search}`);
  const count = (status: Show) => events?.filter((e) => e.status === status).length;

  return (
    <>
      <AdminHeader
        tab="events"
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden /> Plan an event
          </Button>
        }
      />
      <AdminBody>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Which events"
            value={show}
            onChange={setShow}
            options={(Object.keys(EVENT_STATUS) as Show[]).map((value) => ({ value, label: EVENT_STATUS[value].label, count: count(value) }))}
          />
          <SearchInput value={search} onChange={setSearch} label="Title or place" className="sm:ml-auto" />
        </div>

        {error ? (
          <Notice tone="error" title="The events could not be loaded">
            {error}
          </Notice>
        ) : !events ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : matching.length === 0 ? (
          <Notice
            title={search ? "No event matches" : `No ${EVENT_STATUS[show].label.toLowerCase()} events`}
            action={
              show === "UPCOMING" && !search ? (
                <Button onClick={() => setEditing("new")}>
                  <Plus aria-hidden /> Plan an event
                </Button>
              ) : undefined
            }
          />
        ) : (
          <SpotlightList className="divide-y divide-hairline rounded-panel border border-border bg-surface/92">
            {shown.map((event) => (
              <li key={event.id} data-hue={event.eventType ? EVENT_HUES[event.eventType] : undefined} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3 transition-colors hover:bg-surface-2/50 sm:p-4">
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-control bg-ground max-sm:hidden">
                  {event.coverImageUrl ? (
                    <Image src={event.coverImageUrl} alt="" fill sizes="96px" className="object-cover" />
                  ) : (
                    <CalendarDays className="absolute inset-0 m-auto size-6 text-primary" aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1 basis-60">
                  <Link href={`/admin/events/${event.id}`} className="font-heading text-lead leading-snug font-medium underline-offset-4 hover:underline">
                    {event.title}
                  </Link>
                  <p className="mt-0.5 text-meta text-fg-muted">
                    {formatEventDate(event.eventDate, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}, {event.location}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
                    {event.eventType && <Pill tone="primary">{EVENT_TYPE_LABELS[event.eventType]}</Pill>}
                    {event.status === "UPCOMING" && istDate(event.eventDate).getTime() < now && <Pill tone="warn">Date has passed</Pill>}
                    {event.showWinners && <Pill tone="ok">Winners public</Pill>}
                    {(event.registrationCount ?? 0) > 0 && <Pill>{plural(event.registrationCount ?? 0, "RSVP")}</Pill>}
                  </div>
                </div>
                <div className="ml-auto flex items-center gap-1.5">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/events/${event.id}`}>
                      <UserCheck aria-hidden /> Attendance
                    </Link>
                  </Button>
                  <RowMenu
                    label={`More for ${event.title}`}
                    actions={[
                      { label: "Edit details", icon: PencilLine, onSelect: () => setEditing(event) },
                      { label: "View on the site", icon: ExternalLink, onSelect: () => router.push(`/events/${event.id}`) },
                      event.status === "UPCOMING" && { label: "Mark as completed", icon: CheckCircle2, onSelect: () => complete(event) },
                      event.status === "UPCOMING" && { label: "Cancel the event", icon: Ban, onSelect: () => cancel(event) },
                      event.status !== "UPCOMING" && { label: "Reopen", icon: RotateCcw, onSelect: () => reopen(event) },
                      { label: "Delete", icon: Trash2, danger: true, onSelect: () => remove(event) },
                    ]}
                  />
                </div>
              </li>
            ))}
          </SpotlightList>
        )}
        {pager}
      </AdminBody>
      {editing && (
        <EventSheet
          key={editing === "new" ? "new" : editing.id}
          event={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async (message) => {
            setEditing(null);
            toast.success(message);
            await load();
          }}
        />
      )}
      {confirmDialog}
    </>
  );
}

/** Plans an event, or edits one. */
export function EventSheet({ event, onClose, onSaved }: { event: Event | null; onClose: () => void; onSaved: (message: string) => void | Promise<void> }) {
  const [initial] = useState(() => (event ? formFrom(event) : EMPTY));
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<EventForm>) => setForm((f) => ({ ...f, ...change }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const payload: EventRequest = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      // The input gives "YYYY-MM-DDTHH:mm" and the API wants India's wall-clock
      // time, so what was typed is sent as it is rather than as a UTC instant.
      eventDate: form.eventDate.length === 16 ? `${form.eventDate}:00` : form.eventDate,
      location: form.location.trim(),
      coverImageUrl: form.coverImageUrl.trim() || null,
      eventType: form.eventType || null,
      codeforcesContestUrl: form.codeforcesContestUrl.trim() || null,
      showContestLink: form.showContestLink,
      showWinners: form.showWinners,
      showAttendeeCount: form.showAttendeeCount,
    };
    try {
      const saved = event ? await eventsService.updateEvent(event.id, payload) : await eventsService.createEvent(payload);
      // The server's message also says whether its contest was added to Contests.
      await onSaved(saved.message || (event ? "Changes saved." : "Event planned."));
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save the event."));
      setBusy(false);
    }
  };

  return (
    <FormSheet
      open
      title={event ? "Edit event" : "Plan an event"}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      busy={busy}
      error={error}
      submitLabel={event ? "Save changes" : "Plan event"}
      onClose={onClose}
      onSubmit={save}
    >
      <Field label="Title" required>
        <Input required maxLength={255} placeholder="ICPC orientation and mock contest" value={form.title} onChange={(e) => set({ title: e.target.value })} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Date and time" hint="In IST." required>
          <Input required type="datetime-local" value={form.eventDate} onChange={(e) => set({ eventDate: e.target.value })} />
        </Field>
        <Field label="Place" required>
          <Input required maxLength={255} placeholder="Lab 301, or Online" value={form.location} onChange={(e) => set({ location: e.target.value })} />
        </Field>
      </div>
      <Field label="Description">
        <Textarea rows={4} placeholder="What happens, who it is for, what to bring" value={form.description} onChange={(e) => set({ description: e.target.value })} />
      </Field>
      <Field label="Kind of event" hint="Shown as a label on the events page.">
        <Select value={form.eventType} onChange={(e) => set({ eventType: e.target.value as EventType | "" })}>
          <option value="">No label</option>
          {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((type) => (
            <option key={type} value={type}>
              {EVENT_TYPE_LABELS[type]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Cover photo">
        <ImageInput folder="cpclub/events" value={form.coverImageUrl} onChange={(coverImageUrl) => set({ coverImageUrl })} />
      </Field>
      <Field label="Codeforces contest" hint="Its link. Leave empty for a lecture or a meet, and the event page has no results section.">
        <Input type="url" placeholder="https://codeforces.com/contest/1234" value={form.codeforcesContestUrl} onChange={(e) => set({ codeforcesContestUrl: e.target.value })} />
      </Field>
      <fieldset className="rounded-panel border border-border px-4 pt-1 pb-1.5">
        <legend className="px-1.5 text-sm font-semibold">Show on the site</legend>
        <div className="divide-y divide-hairline">
          <Toggle label="Contest link" hint="Turn on when the round opens." checked={form.showContestLink} onChange={(showContestLink) => set({ showContestLink })} />
          <Toggle label="Winners" hint="Record them any time. This announces them." checked={form.showWinners} onChange={(showWinners) => set({ showWinners })} />
          <Toggle label="How many attended" checked={form.showAttendeeCount} onChange={(showAttendeeCount) => set({ showAttendeeCount })} />
        </div>
      </fieldset>
    </FormSheet>
  );
}
