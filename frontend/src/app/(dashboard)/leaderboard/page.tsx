import type { Metadata } from "next";

import LeaderboardDashboard from "@/components/site/leaderboard-dashboard";
import { PageHeader, Section } from "@/components/site/primitives";
import { WeeklyHighlights } from "@/components/site/weekly-highlights";
import { getPublicLatestAwards, getPublicLeaderboard } from "@/lib/public-data";
import { formatServerTimestamp } from "@/lib/utils";

// Rendered per request, never at build time (the backend may be asleep during a
// deploy). The data comes from a 60-second cache, so a visit does not wait.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Leaderboard",
  description:
    "Programming Club @ DAU members ranked by Codeforces and LeetCode rating, problems solved, contests and attendance.",
};

export default async function LeaderboardPage() {
  // Read together; if one fails the other still renders.
  const [leaderboard, awards] = await Promise.allSettled([getPublicLeaderboard(), getPublicLatestAwards()]);
  const weekly = awards.status === "fulfilled" && awards.value.computed ? awards.value : null;

  return (
    <>
      <PageHeader
        algorithm="heapsort"
        title="Leaderboard"
        description="Members ranked by rating, solves, contests or attendance."
      />
      {weekly && weekly.awards.length > 0 && (
        <Section className="pb-8">
          <h2 className="mb-3 text-body font-semibold">
            Last week&apos;s best{" "}
            <span className="font-normal text-fg-muted">
              from {formatServerTimestamp(weekly.weekStart, { day: "numeric", month: "long" })}
            </span>
          </h2>
          <WeeklyHighlights data={weekly} />
        </Section>
      )}
      <Section>
        <LeaderboardDashboard initialEntries={leaderboard.status === "fulfilled" ? leaderboard.value : []} />
      </Section>
    </>
  );
}
