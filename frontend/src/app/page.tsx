import type { CSSProperties } from "react";
import Link from "next/link";

import { BingoExample } from "@/components/compete/bingo-example";
import { PixelWordmark } from "@/components/effects/pixel-wordmark";
import { ClubSkyline } from "@/components/home/club-skyline";
import { RankLadder } from "@/components/home/rank-ladder";
import { ContestCountdown } from "@/components/site/contest-countdown";
import { HallOfFameTeaser } from "@/components/site/hall-of-fame-teaser";
import { JoinCta } from "@/components/site/join-cta";
import { Section, SectionHeader, TextLink } from "@/components/site/primitives";
import { PlatformTile } from "@/components/site/platform-tile";
import { SmartPracticeTeaser } from "@/components/site/smart-practice-teaser";
import { WeeklyHighlights } from "@/components/site/weekly-highlights";
import { Button } from "@/components/ui/button";
import { howItWorks } from "@/lib/content/home";
import {
  getPublicCalendar,
  getPublicClubContests,
  getPublicLatestAwards,
  getPublicLatestPosts,
  getPublicLeaderboard,
} from "@/lib/public-data";
import type { Hue } from "@/lib/hues";
import { platformName } from "@/lib/platform-names";
import { formatServerTimestamp, serverDate } from "@/lib/utils";
import type { CalendarItemDto } from "@/types/api";

/** Fewer rated members than this would be a few lonely towers. */
const SKYLINE_MIN = 12;
const UPCOMING = 5;
const HEADLINE = "A home for problem solvers at DAU";
/** The aurora's bands. */
const AURORA = [
  "radial-gradient(38% 34% at 72% 30%, color-mix(in srgb, var(--hue-blue) 46%, transparent), transparent)",
  "radial-gradient(34% 30% at 46% 16%, color-mix(in srgb, var(--hue-teal) 36%, transparent), transparent)",
  "radial-gradient(32% 32% at 90% 16%, color-mix(in srgb, var(--hue-pink) 42%, transparent), transparent)",
  "radial-gradient(26% 26% at 66% 8%, color-mix(in srgb, var(--hue-violet) 44%, transparent), transparent)",
];

// Regenerated in the background at most every five minutes, so a visit never
// waits on the backend.
export const revalidate = 300;

function valueOf<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

export default async function HomePage() {
  // Each section stands alone: one failed read leaves out one section.
  const [leaderboard, calendar, awards, posts, contests] = await Promise.allSettled([
    getPublicLeaderboard(),
    getPublicCalendar(),
    getPublicLatestAwards(),
    getPublicLatestPosts(),
    getPublicClubContests(),
  ]);

  const members = valueOf(leaderboard) ?? [];
  const skyline = members.flatMap((m) => (m.rating ? [{ id: m.id, name: m.name, rating: m.rating }] : []));

  const now = new Date();
  const upcoming = (valueOf(calendar) ?? []).filter((item) => serverDate(item.endsAt) > now);
  // A club event is never crowded out by outside rounds.
  const next = [
    ...upcoming.filter((i) => i.type === "CLUB_EVENT").slice(0, 2),
    ...upcoming.filter((i) => i.type !== "CLUB_EVENT"),
  ]
    .slice(0, UPCOMING)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const weekly = valueOf(awards);
  const hasAwards = Boolean(weekly?.computed && weekly.awards.length > 0);
  const latestPosts = valueOf(posts)?.content ?? [];
  const latestContests = (valueOf(contests) ?? []).slice(0, 3);

  return (
    <>
      <div className="skyline-sky relative isolate overflow-hidden">
        <div aria-hidden className="aurora">
          {AURORA.map((background, i) => (
            <span key={background} style={{ "--i": i, background } as CSSProperties} />
          ))}
        </div>
        {skyline.length >= SKYLINE_MIN && <ClubSkyline members={skyline} />}
        {skyline.length >= SKYLINE_MIN && (
          <p className="pointer-events-none absolute right-4 bottom-3 rounded-sm bg-background/85 px-1.5 text-xs text-fg-muted">
            One tower for each rated member, tallest rating on the right
          </p>
        )}
        <div className="pointer-events-none relative container-page flex min-h-[44rem] flex-col pt-14 pb-72 lg:min-h-[min(88svh,56rem)] lg:pt-[max(4rem,11svh)]">
          <h1 className="max-w-[12ch] font-heading text-[clamp(2.9rem,7.6vw,6.25rem)] leading-[0.96] font-medium tracking-[-0.035em]">
            {HEADLINE.split(" ").map((word, i) => (
              <span key={word}>
                <span className="enter inline-block" style={{ "--i": i } as CSSProperties}>
                  {word}
                </span>{" "}
              </span>
            ))}
          </h1>
          <p className="enter mt-6 max-w-[42ch] text-lead text-fg-muted text-pretty" style={{ "--i": 7 } as CSSProperties}>
            Club contests, practice picked for your level, and a leaderboard
            {members.length > 0 ? ` of ${members.length} members` : ""} synced from Codeforces and LeetCode.
          </p>
          <div
            className="enter pointer-events-auto mt-8 flex w-fit flex-wrap gap-3"
            style={{ "--i": 9 } as CSSProperties}
          >
            <JoinCta size="lg" />
            <Button asChild variant="outline" size="lg" className="bg-background/60">
              <Link href="/leaderboard">See the leaderboard</Link>
            </Button>
          </div>
        </div>
      </div>

      {upcoming.length > 0 && (
        <Section hue="teal" className="pt-14">
          <ContestCountdown items={upcoming.slice(0, 12)} />
        </Section>
      )}

      <SmartPracticeTeaser />

      {(next.length > 0 || hasAwards) && (
        <Section className="reveal pt-20">
          <div className="grid gap-x-14 gap-y-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            {next.length > 0 && (
              <div data-hue="teal" className={hasAwards ? undefined : "lg:col-span-2"}>
                <SectionHeader title="Coming up" action={{ href: "/calendar", label: "Full calendar" }} />
                <ol className="mt-5 divide-y divide-hairline border-t-2 border-b border-t-primary border-b-hairline">
                  {next.map((item) => (
                    <UpcomingRow key={`${item.type}-${item.id}`} item={item} />
                  ))}
                </ol>
              </div>
            )}
            {hasAwards && weekly && (
              <div>
                <SectionHeader
                  title="Last week's best"
                  description={`Week of ${formatServerTimestamp(weekly.weekStart, { day: "numeric", month: "long" })}`}
                />
                <div className="mt-5">
                  <WeeklyHighlights data={weekly} stacked />
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      {members.length > 0 && <RankLadder ratings={members.filter((m) => m.rating).map((m) => m.rating ?? 0)} />}

      <Section hue="pink" className="reveal grid items-center gap-x-16 gap-y-8 pt-20 md:grid-cols-[1fr_minmax(0,22rem)]">
        <div>
          <h2 className="font-heading text-[clamp(1.5rem,2.8vw,2rem)] leading-tight font-medium tracking-[-0.015em]">
            Play a round of CP Bingo
          </h2>
          <p className="mt-3 max-w-[54ch] text-body text-fg-muted text-pretty">
            Two to eight teams, one board of Codeforces problems. The first to solve a problem takes its square, and a
            full row, column or diagonal wins. It works just as well one against one.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link href="/compete/create">Start a match</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/compete">How it works</Link>
            </Button>
          </div>
        </div>
        <BingoExample className="max-w-[22rem]" />
      </Section>

      {(latestContests.length > 0 || latestPosts.length > 0) && (
        <Section className="reveal pt-20">
          <div className="grid gap-x-14 gap-y-14 lg:grid-cols-2">
            {latestContests.length > 0 && (
              <RecentList
                hue="violet"
                title="Club contests"
                action={{ href: "/contests", label: "All contests" }}
                items={latestContests.map((c) => ({
                  key: c.id,
                  href: `/contests/${c.id}`,
                  title: c.name,
                  detail: formatServerTimestamp(c.startsAt, { day: "numeric", month: "long", year: "numeric" }),
                  value: `${c.participantCount} took part`,
                }))}
              />
            )}
            {latestPosts.length > 0 && (
              <RecentList
                hue="pink"
                title="From the blog"
                action={{ href: "/blog", label: "All posts" }}
                items={latestPosts.map((p) => ({
                  key: p.id,
                  href: `/blog/${p.slug}`,
                  title: p.title,
                  detail: `By ${p.authorName}`,
                  value: `${p.readMinutes} min read`,
                }))}
              />
            )}
          </div>
        </Section>
      )}

      <HallOfFameTeaser />

      <Section className="reveal pt-20">
        <SectionHeader title="How to get on the board" />
        <ol className="mt-7 grid gap-x-10 gap-y-8 md:grid-cols-3">
          {howItWorks.map((step, i) => (
            <li key={step.title} data-hue={step.hue} className="flex gap-4">
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primary font-heading text-lead font-medium text-on-solid"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="pt-1 text-lead leading-tight font-semibold">
                  <Link href={step.href} className="underline-offset-4 hover:underline">
                    {step.title}
                  </Link>
                </h3>
                <p className="mt-1.5 text-body text-fg-muted text-pretty">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section className="reveal pt-20 text-center">
        <PixelWordmark text="Programming Club" className="h-[clamp(4.5rem,13vw,11rem)]" />
        <h2 className="mt-4 font-heading text-[clamp(1.5rem,2.8vw,2rem)] leading-tight font-medium tracking-[-0.015em]">
          Ready to compete?
        </h2>
        <p className="mx-auto mt-3 max-w-[46ch] text-body text-fg-muted text-pretty">
          Bring your handle. We&apos;ll bring the problems, the rounds, and the people to solve them with.
        </p>
        <JoinCta size="lg" className="mt-6" />
      </Section>
    </>
  );
}

function UpcomingRow({ item }: { item: CalendarItemDto }) {
  const isClub = item.type === "CLUB_EVENT";
  const content = (
    <>
      <time dateTime={serverDate(item.startsAt).toISOString()} className="w-24 shrink-0">
        <span className="block text-sm font-semibold">
          {formatServerTimestamp(item.startsAt, { weekday: "short", day: "numeric", month: "short" })}
        </span>
        <span className="block text-meta text-fg-muted tabular-nums">
          {formatServerTimestamp(item.startsAt, { hour: "numeric", minute: "2-digit" })} IST
        </span>
      </time>
      <PlatformTile platform={item.platform} isClub={isClub} />
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-pretty">{item.title}</span>
        <span className={isClub ? "block text-meta font-semibold text-medal" : "block text-meta text-fg-muted"}>
          {isClub ? "Club event" : platformName(item.platform)}
        </span>
      </span>
    </>
  );
  const className = "-mx-3 flex items-start gap-4 rounded-control px-3 py-3.5 transition-colors hover:bg-surface-2";
  return (
    <li>
      {isClub ? (
        <Link href={`/events/${item.id.replace("event-", "")}`} className={className}>
          {content}
        </Link>
      ) : (
        <a href={item.url} target="_blank" rel="noopener noreferrer" className={className}>
          {content}
          <span className="sr-only">Opens in a new tab</span>
        </a>
      )}
    </li>
  );
}

function RecentList({
  hue,
  title,
  action,
  items,
}: {
  hue: Hue;
  title: string;
  action: { href: string; label: string };
  items: { key: number; href: string; title: string; detail: string; value: string }[];
}) {
  return (
    <div data-hue={hue}>
      <div className="flex items-end justify-between gap-6">
        <h2 className="font-heading text-xl font-medium tracking-[-0.01em]">{title}</h2>
        <TextLink href={action.href}>{action.label}</TextLink>
      </div>
      <ul className="mt-4 divide-y divide-hairline border-t-2 border-b border-t-primary border-b-hairline">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className="-mx-3 flex items-baseline justify-between gap-4 rounded-control px-3 py-3.5 transition-colors hover:bg-surface-2"
            >
              <span className="min-w-0">
                <span className="block text-body font-semibold text-pretty">{item.title}</span>
                <span className="block text-meta text-fg-muted">{item.detail}</span>
              </span>
              <span className="shrink-0 text-meta font-medium text-primary tabular-nums">{item.value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
