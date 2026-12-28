import type { ReactNode } from "react";

import type { DailySolves } from "@/types/api";
import { formatDay } from "@/lib/utils";

/** Platform colours shared by the activity and rating charts. */
export const CF_COLOR = "var(--primary)";
export const LC_COLOR = "var(--medal)";

/**
 * Problems solved per day, Codeforces and LeetCode stacked. Used on member
 * profiles and the admin's CP Practice Group student page.
 */
export function DailySolvesChart({ daily }: { daily: DailySolves[] }) {
  const totals = daily.map((d) => d.codeforces + (d.leetcode ?? 0));
  const max = Math.max(...totals, 1);
  const busiest = daily[totals.indexOf(Math.max(...totals))];
  if (daily.length === 0) return null;

  return (
    <figure>
      <div className="relative h-40 border-b border-border" aria-hidden>
        <span className="absolute top-0 left-0 text-xs text-fg-subtle tabular-nums">{max}</span>
        <div className="absolute inset-x-0 top-2 border-t border-dashed border-hairline" style={{ left: "1.75rem" }} />
        <div className="chart-rise absolute inset-x-0 top-2 bottom-0 flex items-end gap-px pl-7 sm:gap-1">
          {daily.map((d, i) => (
            <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end rounded-t-sm hover:bg-surface-2">
              {(d.leetcode ?? 0) > 0 && (
                <span className="rounded-t-sm" style={{ height: `${((d.leetcode ?? 0) / max) * 100}%`, background: LC_COLOR }} />
              )}
              {d.codeforces > 0 && (
                <span
                  className={(d.leetcode ?? 0) > 0 ? undefined : "rounded-t-sm"}
                  style={{ height: `${(d.codeforces / max) * 100}%`, background: CF_COLOR }}
                />
              )}
              <span
                className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden w-max rounded-control border border-border bg-surface-3 px-3 py-2 text-xs group-hover:block ${
                  i > daily.length / 2 ? "right-0" : "left-0"
                }`}
              >
                <strong className="block">{formatDay(d.date, { weekday: "short", day: "numeric", month: "short" })}</strong>
                Codeforces {d.codeforces}, LeetCode {d.leetcode ?? "not recorded"}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex justify-between pl-7 text-xs text-fg-subtle" aria-hidden>
        <span>{formatDay(daily[0].date, { day: "numeric", month: "short" })}</span>
        <span>{formatDay(daily[daily.length - 1].date, { day: "numeric", month: "short" })}</span>
      </div>
      <figcaption className="sr-only">
        Problems solved each day. {totals.reduce((a, b) => a + b, 0)} in all, the most on {formatDay(busiest.date)} with {max}.
      </figcaption>
    </figure>
  );
}

export function ChartLegend() {
  return (
    <div className="flex items-center gap-4 text-meta text-fg-muted" aria-hidden>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm" style={{ background: CF_COLOR }} />
        Codeforces
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm" style={{ background: LC_COLOR }} />
        LeetCode
      </span>
    </div>
  );
}

export function ChartTip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-control border border-border bg-surface-3 px-3 py-2 text-xs text-foreground">
      <p className="mb-1 font-semibold">{title}</p>
      <div className="space-y-0.5 text-fg-muted tabular-nums">{children}</div>
    </div>
  );
}
