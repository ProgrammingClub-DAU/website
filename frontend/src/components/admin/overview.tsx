"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, ChevronRight, FileText, Images, RefreshCw, Swords, Trophy, UserCheck, UserCog, type LucideIcon } from "lucide-react";

import { openAdminTab } from "@/components/admin/admin-shell";
import { SyncLights } from "@/components/admin/sync-lights";
import { AdminBody, Panel } from "@/components/admin/ui";
import { DotDigits } from "@/components/effects/dot-digits";
import { SpotlightList } from "@/components/effects/spotlight";
import { PageHeader } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/notice";
import { adminHref } from "@/lib/admin-sections";
import type { Hue } from "@/lib/hues";
import { eventsService } from "@/lib/services/events";
import { SYNC_STATUS, syncJobLabel } from "@/lib/sync-jobs";
import { cn, formatEventDate, istDate } from "@/lib/utils";
import { isSyncProblem, useAdminAttention } from "@/store/admin-attention";
import { useAuthStore } from "@/store/auth";
import type { Event } from "@/types/api";

const HOUR = 3_600_000;

/** The admin's first page: what is waiting, what is next, and where to start. */
export function Overview() {
  const name = useAuthStore((s) => s.user?.fullName?.split(" ")[0]);
  const { posts, health } = useAdminAttention();
  const [events, setEvents] = useState<Event[] | null>(null);
  // Read once: the page is about today, not this second.
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let ignore = false;
    eventsService
      .getAllAdmin()
      .then((list) => !ignore && setEvents(list))
      .catch(() => !ignore && setEvents([]));
    return () => {
      ignore = true;
    };
  }, []);

  const open = (events ?? []).filter((e) => e.status === "UPCOMING").sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  // Six hours' grace: an event that started this morning is still on.
  const next = open.find((e) => istDate(e.eventDate).getTime() > now - 6 * HOUR);
  const overdue = open.filter((e) => istDate(e.eventDate).getTime() <= now - 6 * HOUR);
  const problems = (health ?? []).filter(isSyncProblem);

  const waiting: { key: string; hue: Hue; icon: LucideIcon; href: string; title: string; detail: string }[] = [
    ...(posts ?? []).map((post) => ({
      key: `post-${post.id}`,
      hue: "pink" as const,
      icon: FileText,
      href: adminHref("blogs", { post: String(post.id) }),
      title: post.title,
      detail: `A post by ${post.authorName}, waiting for review`,
    })),
    ...overdue.map((event) => ({
      key: `event-${event.id}`,
      hue: "orange" as const,
      icon: CheckCircle2,
      href: `/admin/events/${event.id}`,
      title: event.title,
      detail: `Was on ${formatEventDate(event.eventDate, { day: "numeric", month: "long" })} and is still listed as upcoming`,
    })),
    ...problems.map((h) => ({
      key: `sync-${h.job}`,
      hue: "gold" as const,
      icon: RefreshCw,
      href: adminHref("sync"),
      title: syncJobLabel(h.job),
      detail: `Sync ${SYNC_STATUS[h.status].label.toLowerCase()}${h.membersFailed > 0 ? `: ${h.membersFailed} could not be read` : ""}`,
    })),
  ];
  const loading = posts === null && health === null && events === null;

  const actions: { hue: Hue; icon: LucideIcon; href: string; title: string; detail: string }[] = [
    {
      hue: "green",
      icon: UserCheck,
      href: next ? `/admin/events/${next.id}` : adminHref("events"),
      title: "Take attendance",
      detail: next ? `For ${next.title}` : "Pick an event, then check people in",
    },
    { hue: "orange", icon: CalendarPlus, href: adminHref("events", { new: "1" }), title: "Plan an event", detail: "Contest, lecture or meet, with a cover" },
    { hue: "violet", icon: Swords, href: adminHref("contests", { new: "1" }), title: "Add a club round", detail: "Paste its Codeforces link" },
    { hue: "pink", icon: Images, href: adminHref("galleries"), title: "Upload photos", detail: "To an event, or a batch" },
    { hue: "gold", icon: Trophy, href: adminHref("hallOfFame", { new: "1" }), title: "Record an achievement", detail: "For the Hall of Fame" },
    { hue: "teal", icon: UserCog, href: adminHref("members"), title: "Change someone's post", detail: "Core, batch representative, admin access" },
  ];

  return (
    <>
      <PageHeader
        algorithm="life"
        title={name ? `Hello, ${name}` : "Overview"}
        description={
          loading
            ? "Checking what needs you."
            : waiting.length === 0
              ? "Nothing is waiting for you."
              : `${waiting.length} ${waiting.length === 1 ? "thing needs" : "things need"} you.`
        }
        className="md:pt-10 md:pb-10"
      />
      <AdminBody>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Panel title="Needs you">
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : waiting.length === 0 ? (
              <p className="flex items-center gap-2.5 text-sm text-fg-muted">
                <CheckCircle2 className="size-5 shrink-0 text-ok" aria-hidden />
                No posts to review, every sync is healthy, and past events are closed.
              </p>
            ) : (
              <ul className="-mx-2">
                {waiting.map((item) => (
                  <li key={item.key} data-hue={item.hue} className="border-hairline not-first:border-t">
                    <Link
                      href={item.href}
                      onClick={(event) => openAdminTab(event, item.href)}
                      className="group flex items-center gap-3.5 rounded-control px-2 py-3 transition-colors hover:bg-surface-2"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary/18 text-primary">
                        <item.icon className="size-4.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{item.title}</span>
                        <span className="block text-meta text-fg-muted">{item.detail}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-1">
            <NextEvent event={next} loading={events === null} now={now} />
            <Panel
              title="Sync"
              action={
                <Button asChild variant="ghost" size="sm" className="-my-1 -mr-2">
                  <Link href={adminHref("sync")} onClick={(event) => openAdminTab(event, adminHref("sync"))}>
                    Open
                  </Link>
                </Button>
              }
            >
              {health ? <SyncLights health={health} /> : <Skeleton className="h-7" />}
              <p className="mt-3 text-sm text-fg-muted">
                {!health
                  ? "Reading the jobs."
                  : problems.length === 0
                    ? "Ratings, solves and calendars are up to date."
                    : `${problems.length} of ${health.length} jobs need a look.`}
              </p>
            </Panel>
          </div>
        </div>

        <section>
          <h2 className="mb-4 font-heading text-lg font-medium">Start something</h2>
          <SpotlightList className="grid gap-px overflow-hidden rounded-panel border border-border bg-border sm:grid-cols-2 xl:grid-cols-3">
            {actions.map((action) => (
              <li key={action.title} data-hue={action.hue} className="bg-surface/92">
                <Link
                  href={action.href}
                  onClick={(event) => openAdminTab(event, action.href)}
                  className="group flex h-full items-center gap-4 p-5 focus-visible:-outline-offset-4"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary/18 text-primary transition-colors group-hover:bg-primary group-hover:text-on-solid">
                    <action.icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-body font-semibold">{action.title}</span>
                    <span className="line-clamp-1 text-meta text-fg-muted">{action.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </SpotlightList>
        </section>
      </AdminBody>
    </>
  );
}

function NextEvent({ event, loading, now }: { event?: Event; loading: boolean; now: number }) {
  if (loading) return <Skeleton className="h-48 rounded-panel" />;
  if (!event) {
    return (
      <Panel title="Next event">
        <p className="text-sm text-fg-muted">Nothing is planned yet.</p>
      </Panel>
    );
  }
  const ms = istDate(event.eventDate).getTime() - now;
  const days = Math.floor(ms / (24 * HOUR));
  const [value, unit] = ms <= 0 ? [0, "On now"] : days >= 1 ? [days, days === 1 ? "day to go" : "days to go"] : [Math.max(1, Math.round(ms / HOUR)), "hours to go"];
  return (
    <section data-hue="orange" className="countdown relative isolate flex flex-col justify-between gap-5 overflow-hidden rounded-panel border border-border bg-surface p-5 md:p-6">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-fg-muted">Next event</h2>
          <p className="mt-1 font-heading text-xl leading-snug font-medium text-balance">{event.title}</p>
        </div>
        <div className="shrink-0 text-center">
          {ms > 0 && <DotDigits text={String(value).padStart(2, "0")} className="ml-auto w-16 text-medal" />}
          <p className={cn("mt-2 text-xs", ms > 0 ? "text-fg-muted" : "font-semibold text-ok")}>
            {ms > 0 && <span className="sr-only">{value} </span>}
            {unit}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-meta text-fg-muted">
          {formatEventDate(event.eventDate, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}, {event.location}
        </p>
        <Button asChild size="sm" variant="outline">
          <Link href={`/admin/events/${event.id}`}>Open</Link>
        </Button>
      </div>
    </section>
  );
}
