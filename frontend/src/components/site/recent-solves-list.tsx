import { rankColor, ratingToRank } from "@/lib/cf-ranks";
import { timeAgo } from "@/lib/practice";
import { cn, serverDate } from "@/lib/utils";
import type { RecentSolve } from "@/types/api";

/** The latest Codeforces solves, newest first, each linking to the problem. */
export function RecentSolvesList({ solves, columns = 1 }: { solves: RecentSolve[]; columns?: 1 | 2 }) {
  if (solves.length === 0) {
    return <p className="text-sm text-fg-muted">No Codeforces solves synced yet.</p>;
  }
  return (
    <ul className={cn("border-t border-hairline", columns === 2 && "md:grid md:grid-cols-2 md:gap-x-10")}>
      {solves.map((p) => (
        <li key={`${p.problemKey}-${p.solvedAt}`} className="flex items-center justify-between gap-3 border-b border-hairline py-2.5">
          <div className="min-w-0">
            {p.url ? (
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate text-sm font-semibold underline-offset-4 hover:underline"
              >
                {p.name}
              </a>
            ) : (
              <span className="block truncate text-sm font-semibold">{p.name}</span>
            )}
            <span className="text-meta text-fg-muted">
              {p.problemKey}, {timeAgo(serverDate(p.solvedAt))}
            </span>
          </div>
          {p.rating && (
            <span className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: rankColor(ratingToRank(p.rating)) }}>
              {p.rating}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
