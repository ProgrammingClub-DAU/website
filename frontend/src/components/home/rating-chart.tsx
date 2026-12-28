"use client";

import { useMemo, useState, type PointerEvent } from "react";

import { ListLink } from "@/components/ui/list-link";
import { CF_RANKS, rankColor, ratingToRank } from "@/lib/cf-ranks";
import { cn } from "@/lib/utils";

export interface RatingLine {
  id: number;
  name: string;
  /** Rating after each recent rated contest, oldest first. */
  ratings: number[];
}

/** Pixel height of the plot. Fixed, so the name labels can be kept apart. */
const HEIGHT = 400;
const LABEL_GAP = 28;
const CONTESTS = 10;

/** Where each name sits: at its line's end, pushed apart where lines finish close together. */
function labelPositions(ends: { id: number; y: number }[]): Map<number, number> {
  const sorted = [...ends].sort((a, b) => a.y - b.y).map((e) => ({ ...e }));
  for (let i = 1; i < sorted.length; i++) {
    sorted[i].y = Math.max(sorted[i].y, sorted[i - 1].y + LABEL_GAP);
  }
  // If that pushed the last ones off the bottom, walk back up.
  let limit = HEIGHT - 14;
  for (let i = sorted.length - 1; i >= 0; i--) {
    sorted[i].y = Math.min(sorted[i].y, limit);
    limit = sorted[i].y - LABEL_GAP;
  }
  return new Map(sorted.map((e) => [e.id, e.y]));
}

/**
 * Members' last rated contests, drawn on the Codeforces rank bands.
 *
 * Every line is a real member and every name links to their profile. With no
 * lines (the backend could not be reached) the bands stand alone.
 */
export function RatingChart({ lines }: { lines: RatingLine[] }) {
  const [activeId, setActiveId] = useState<number | null>(lines[0]?.id ?? null);

  const { min, max } = useMemo(() => {
    const all = lines.flatMap((l) => l.ratings);
    if (all.length === 0) return { min: 1000, max: 2200 };
    return { min: Math.floor(Math.min(...all) / 100) * 100 - 50, max: Math.ceil(Math.max(...all) / 100) * 100 + 60 };
  }, [lines]);

  const y = (rating: number) => HEIGHT - ((rating - min) / (max - min)) * HEIGHT;
  /** Percent across the plot, inset so the end dots are not cut. Shorter histories end at the right. */
  const x = (index: number, length: number) => 1.5 + ((CONTESTS - length + index) / (CONTESTS - 1)) * 97;

  const labels = labelPositions(lines.map((l) => ({ id: l.id, y: y(l.ratings[l.ratings.length - 1]) })));
  const bands = CF_RANKS.map((rank, i) => {
    const top = i + 1 < CF_RANKS.length ? Math.min(CF_RANKS[i + 1].min, max) : max;
    return { ...rank, bottom: Math.max(rank.min, min), top };
  }).filter((band) => band.top > band.bottom);

  const pickNearest = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * (CONTESTS - 1);
    const py = e.clientY - box.top;
    let best: { id: number; distance: number } | null = null;
    for (const line of lines) {
      const position = Math.min(Math.max(at - (CONTESTS - line.ratings.length), 0), line.ratings.length - 1);
      const from = Math.floor(position);
      const to = Math.min(from + 1, line.ratings.length - 1);
      const rating = line.ratings[from] + (line.ratings[to] - line.ratings[from]) * (position - from);
      const distance = Math.abs(y(rating) - py);
      if (!best || distance < best.distance) best = { id: line.id, distance };
    }
    if (best) setActiveId(best.id);
  };

  const active = lines.find((l) => l.id === activeId);

  return (
    <figure>
      <div className="flex">
        <div
          className="relative min-w-0 flex-1 touch-pan-y overflow-hidden rounded-l-panel"
          style={{ height: HEIGHT }}
          onPointerMove={pickNearest}
          onPointerDown={pickNearest}
        >
          {bands.map((band) => (
            <div
              key={band.key}
              className="absolute inset-x-0 border-t"
              style={{
                top: y(band.top),
                height: y(band.bottom) - y(band.top),
                background: `color-mix(in srgb, ${band.color} 13%, transparent)`,
                borderColor: `color-mix(in srgb, ${band.color} 34%, transparent)`,
              }}
            >
              {y(band.bottom) - y(band.top) > 24 && (
                <span className="absolute top-1.5 left-3 text-xs font-semibold" style={{ color: band.color }}>
                  {band.name}
                </span>
              )}
            </div>
          ))}

          <svg
            aria-hidden
            viewBox={`0 0 100 ${HEIGHT}`}
            preserveAspectRatio="none"
            className="rating-draw absolute inset-0 size-full"
          >
            {[...lines]
              .sort((a, b) => Number(a.id === activeId) - Number(b.id === activeId))
              .map((line) => (
                <polyline
                  key={line.id}
                  points={line.ratings.map((r, i) => `${x(i, line.ratings.length)},${y(r)}`).join(" ")}
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                  className={cn(
                    "transition-[stroke,stroke-width] duration-150",
                    line.id === activeId ? "stroke-foreground stroke-[3]" : "stroke-fg-subtle/60 stroke-[1.5]"
                  )}
                />
              ))}
          </svg>

          {/* The highlighted member's contests, one dot each in its rank colour. */}
          {active?.ratings.map((rating, i) => (
            <span
              key={i}
              aria-hidden
              className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground"
              style={{
                left: `${x(i, active.ratings.length)}%`,
                top: y(rating),
                background: rankColor(ratingToRank(rating)),
              }}
            />
          ))}
        </div>

        {lines.length > 0 && (
          <ul className="relative w-28 shrink-0 sm:w-52" style={{ height: HEIGHT }}>
            {lines.map((line) => {
              const last = line.ratings[line.ratings.length - 1];
              return (
                <li key={line.id} className="absolute inset-x-0 -translate-y-1/2 pl-2.5" style={{ top: labels.get(line.id) }}>
                  <ListLink
                    href={`/profile/${line.id}`}
                    onPointerEnter={() => setActiveId(line.id)}
                    onFocus={() => setActiveId(line.id)}
                    className={cn(
                      "flex items-baseline justify-between gap-2 rounded-sm px-1.5 py-1 text-meta leading-tight transition-colors",
                      line.id === activeId ? "bg-surface-3 font-semibold text-foreground" : "text-fg-muted"
                    )}
                  >
                    <span className="truncate">
                      <span className="sm:hidden">{line.name.split(" ")[0]}</span>
                      <span className="hidden sm:inline">{line.name}</span>
                    </span>
                    <span className="font-semibold tabular-nums" style={{ color: rankColor(ratingToRank(last)) }}>
                      {last}
                    </span>
                  </ListLink>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <figcaption className="mt-3 text-meta text-fg-muted">
        {lines.length > 0
          ? `The club's top ${lines.length} on Codeforces, over their last ${CONTESTS} rated contests.`
          : "The Codeforces rank bands every rating on this site is coloured by."}
      </figcaption>
    </figure>
  );
}
