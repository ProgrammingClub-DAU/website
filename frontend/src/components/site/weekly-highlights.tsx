import Link from "next/link";

import { SpotlightList } from "@/components/effects/spotlight";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { AWARD_TYPE_LABELS, type LatestWeeklyAwardsResponseDto, type WeeklyAwardDto } from "@/types/api";

/** What the award was won with, in words. */
export function awardValue(award: Pick<WeeklyAwardDto, "awardType" | "metricValue" | "platform">): string {
  switch (award.awardType) {
    case "BIGGEST_RATING_JUMP":
      return `+${award.metricValue} on ${award.platform === "LEETCODE" ? "LeetCode" : "Codeforces"}`;
    case "MOST_SOLVED":
      return `${award.metricValue} ${award.metricValue === 1 ? "problem" : "problems"}`;
    default:
      return `${award.metricValue} points`;
  }
}

/**
 * Last week's three winners, each a link to their profile.
 * Renders nothing when no awards have been worked out yet.
 */
export function WeeklyHighlights({
  data,
  stacked = false,
}: {
  data: LatestWeeklyAwardsResponseDto | null;
  /** One under another, for a narrow column. */
  stacked?: boolean;
}) {
  if (!data?.computed || data.awards.length === 0) return null;
  return (
    <SpotlightList
      className={cn(
        "divide-y divide-hairline rounded-panel border border-hairline bg-surface",
        !stacked && "lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0"
      )}
    >
      {data.awards.map((award) => (
        <li key={award.id}>
          <Link
            href={`/profile/${award.userId}`}
            className="flex h-full items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-surface-2 focus-visible:-outline-offset-2"
          >
            <Avatar src={award.avatarUrl} name={award.userName} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{award.userName}</span>
              <span className="block text-meta text-fg-muted">{AWARD_TYPE_LABELS[award.awardType]}</span>
            </span>
            <span className="text-right text-meta font-semibold whitespace-nowrap tabular-nums">{awardValue(award)}</span>
          </Link>
        </li>
      ))}
    </SpotlightList>
  );
}
