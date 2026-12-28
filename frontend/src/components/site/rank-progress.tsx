import type { CSSProperties } from "react";

import { CF_RANKS, ratingToRank } from "@/lib/cf-ranks";

const CELLS = 24;

/** How far a rating is through its Codeforces rank, and what the next one takes. */
export function RankProgress({ rating }: { rating: number }) {
  const at = CF_RANKS.findIndex((r) => r.key === ratingToRank(rating));
  const rank = CF_RANKS[at];
  const next = CF_RANKS[at + 1];
  const lit = next ? Math.max(1, Math.floor(((rating - rank.min) / (next.min - rank.min)) * CELLS)) : CELLS;

  return (
    <div>
      <div aria-hidden className="flex gap-0.5">
        {Array.from({ length: CELLS }, (_, i) => (
          <span
            key={i}
            className={i < lit ? "cell-on h-2.5 flex-1 rounded-[1px]" : "h-2.5 flex-1 rounded-[1px] bg-surface-3"}
            style={i < lit ? ({ "--i": i, background: rank.color } as CSSProperties) : undefined}
          />
        ))}
      </div>
      <p className="mt-2 text-meta text-fg-muted">
        {next ? (
          <>
            <span className="font-semibold text-foreground tabular-nums">{next.min - rating}</span> to{" "}
            <span className="font-semibold" style={{ color: next.color }}>
              {next.name}
            </span>
          </>
        ) : (
          "At the top of the ladder"
        )}
      </p>
    </div>
  );
}
