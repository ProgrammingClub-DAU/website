// Rendered per request, never at build time; the data is cached for 60 seconds.
export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, Section, SectionHeader } from "@/components/site/primitives";
import { Notice } from "@/components/ui/notice";
import { contestKindLabel, formatDuration } from "@/lib/contests";
import { getPublicClubContests, getPublicSeasons } from "@/lib/public-data";
import { formatDay, formatServerTimestamp } from "@/lib/utils";
import type { ClubContestSummaryDto, SeasonDto } from "@/types/api";

export const metadata: Metadata = {
  title: "Contests",
  description: "Ranklists and upsolving for every contest run by the Programming Club @ DAU, and the season championship.",
};

export default async function ContestsPage() {
  const [contests, seasons] = await Promise.all([
    getPublicClubContests().catch((error): ClubContestSummaryDto[] | null => {
      console.error("Contests page: could not load contests:", error);
      return null;
    }),
    getPublicSeasons().catch((): SeasonDto[] => []),
  ]);

  return (
    <>
      <PageHeader
        algorithm="sieve"
        title="Contests"
        description="Contests the club has run on Codeforces, each with its own club ranklist and a record of who went back to solve what they missed."
      />
      <Section className="space-y-16">
        {seasons.length > 0 && (
          <ul className="grid gap-4 md:grid-cols-2">
            {seasons.map((season) => (
              <li key={season.id}>
                <Link
                  href={`/contests/seasons/${season.id}`}
                  className="block h-full rounded-panel bg-surface-2 p-6 transition-colors hover:bg-surface-3"
                >
                  <h2 className="font-heading text-xl leading-tight font-medium">{season.name}</h2>
                  <p className="mt-1 text-sm text-fg-muted">
                    {formatDay(season.startsOn)} to {formatDay(season.endsOn)}.{" "}
                    {season.countBest != null
                      ? `Each member's best ${season.countBest} contests count.`
                      : "Every contest counts."}
                  </p>
                  <p className="mt-4 text-sm font-semibold text-primary">Championship standings</p>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <section>
          {seasons.length > 0 && <SectionHeader title="All contests" className="mb-4" />}
          {contests === null ? (
            <Notice tone="error" title="Could not load the contests">
              The server may be waking up. Refresh in a few seconds.
            </Notice>
          ) : contests.length === 0 ? (
            <Notice title="No club contests yet">They appear here once the club runs one.</Notice>
          ) : (
            <ul className="border-t border-hairline">
              {contests.map((contest) => (
                <li
                  key={contest.id}
                  className="grid items-center gap-x-8 gap-y-2 border-b border-hairline py-5 md:grid-cols-[8rem_minmax(0,1fr)_auto]"
                >
                  <time dateTime={contest.startsAt} className="text-sm text-fg-muted">
                    {formatServerTimestamp(contest.startsAt, { day: "numeric", month: "short", year: "numeric" })}
                  </time>
                  <div className="min-w-0">
                    <h3 className="text-lead leading-snug font-bold">
                      <Link href={`/contests/${contest.id}`} className="underline-offset-4 hover:underline">
                        {contest.name}
                      </Link>
                    </h3>
                    <p className="text-sm text-fg-muted">
                      {contestKindLabel(contest.kind)}, {formatDuration(contest.durationSeconds)},{" "}
                      {contest.participantCount} took part
                    </p>
                  </div>
                  <p className="flex gap-5 text-sm font-semibold text-primary">
                    <Link href={`/contests/${contest.id}`} className="underline-offset-4 hover:underline">
                      Ranklist<span className="sr-only"> of {contest.name}</span>
                    </Link>
                    <Link href={`/contests/${contest.id}?tab=upsolve`} className="underline-offset-4 hover:underline">
                      Upsolving<span className="sr-only"> for {contest.name}</span>
                    </Link>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </Section>
    </>
  );
}
