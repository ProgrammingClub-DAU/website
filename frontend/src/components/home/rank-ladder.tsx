import type { CSSProperties } from "react";

import { Section, SectionHeader } from "@/components/site/primitives";
import { CF_RANKS, ratingToRank } from "@/lib/cf-ranks";

/**
 * The Codeforces ranks as a staircase, with how many of the club stand on each
 * step. The one place that explains the colours used beside every rating.
 *
 * The steps grow as the section scrolls into view, in browsers that can do that
 * in CSS alone. Everywhere else they are simply there.
 */
export function RankLadder({ ratings }: { ratings: number[] }) {
  const counts = CF_RANKS.map((rank) => ratings.filter((r) => ratingToRank(r) === rank.key).length);
  return (
    <Section className="pt-20">
      <SectionHeader
        title="Everyone starts grey"
        description="The colours beside every rating here are Codeforces ranks. This is the whole ladder, and where the club stands on it today."
        action={{ href: "/leaderboard", label: "See the leaderboard" }}
      />
      <ol className="mt-8 grid grid-cols-7 items-end gap-1 sm:gap-2.5">
        {CF_RANKS.map((rank, i) => (
          <li key={rank.key} className="min-w-0 text-center">
            <p className="mb-2 text-meta font-semibold text-fg-muted tabular-nums">{i === 0 ? "0" : rank.min}</p>
            <div
              className="ladder-step flex items-start justify-center rounded-t-control border-t-4"
              style={
                {
                  "--i": i,
                  height: `clamp(${3 + i * 1.1}rem, ${6 + i * 3}vw, ${4.5 + i * 2.1}rem)`,
                  borderColor: rank.color,
                  background: `color-mix(in srgb, ${rank.color} 34%, var(--background))`,
                } as CSSProperties
              }
            >
              <p className="pt-2 font-heading text-lg font-medium tabular-nums sm:text-2xl" style={{ color: rank.color }}>
                {counts[i]}
                <span className="sr-only"> members</span>
              </p>
            </div>
            <p className="mt-2 text-xs font-medium sm:text-sm">
              <span className="sm:hidden">{rank.short}</span>
              <span className="hidden sm:inline">{rank.name}</span>
            </p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
