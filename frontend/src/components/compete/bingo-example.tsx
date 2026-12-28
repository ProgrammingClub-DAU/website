import type { CSSProperties } from "react";

import { teamStyle } from "@/lib/compete";
import { cn } from "@/lib/utils";

/** A finished game: blue took the diagonal. "." is a square nobody solved. */
const EXAMPLE = ["b.r.r", ".br.b", "r.b..", "br.b.", ".r..b"].join("");
const RATINGS = [800, 1200, 900, 1500, 1000, 1100, 800, 1300, 900, 1400, 1000, 1600, 1100, 1200, 800, 900, 1300, 1000, 1200, 1500, 1400, 800, 1100, 1600, 1000];
/** The order the squares were taken in, for the animation. */
const PLAYED = [...EXAMPLE].map((cell, i) => (cell === "." ? -1 : (i * 7) % 13));

export function BingoExample({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="An example board. The blue team has won with a diagonal."
      className={cn("grid grid-cols-5 gap-1.5 sm:gap-2", className)}
    >
      {[...EXAMPLE].map((cell, i) => (
        <div key={i} className="relative flex aspect-square items-center justify-center rounded-control bg-surface-2 text-sm font-bold text-fg-muted tabular-nums">
          {RATINGS[i]}
          {cell !== "." && (
            <span
              className={cn("bingo-claim absolute inset-0 flex items-center justify-center rounded-control", i % 6 === 0 && "ring-3 ring-foreground")}
              style={{ ...teamStyle(cell === "b" ? "blue" : "red"), "--i": PLAYED[i] } as CSSProperties}
            >
              {RATINGS[i]}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
