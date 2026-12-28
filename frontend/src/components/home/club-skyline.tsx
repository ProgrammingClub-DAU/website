"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import { useCanvasLoop } from "@/components/effects/use-canvas-loop";
import { CF_RANKS, ratingToRank } from "@/lib/cf-ranks";
import { cn } from "@/lib/utils";

export interface SkylineMember {
  id: number;
  name: string;
  rating: number;
}

/** The 4×4 ordered-dither matrix also used behind the sign-in screens. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const RISE_MS = 1500;
/** How long each light takes to cross, and how often one does. */
const SWEEP_MS = 7000;
/** Brightness steps. Dots of one colour and step are painted together. */
const LEVELS = [0.16, 0.42, 0.95];

/**
 * The club as a city at night: every rated member is a tower of dots, lowest
 * rating on the left, in the colour of their Codeforces rank. The towers rise
 * once, a light climbs through them now and then, and pointing at one says whose
 * it is.
 *
 * Decoration with a shortcut in it. The leaderboard holds the same facts as text.
 */
export function ClubSkyline({ members, className }: { members: SkylineMember[]; className?: string }) {
  const router = useRouter();
  const ref = useRef<HTMLCanvasElement>(null);
  const [people] = useState(() => [...members].sort((a, b) => a.rating - b.rating));

  const picked = useRef<number | null>(null);
  const place = useRef<(index: number) => { x: number; y: number }>(() => ({ x: 0, y: 0 }));
  const [label, setLabel] = useState<{ index: number; x: number; y: number; flip: boolean } | null>(null);

  // The logo intro covers the page on a first visit. The towers wait for it.
  const started = useRef<number | null>(null);
  useEffect(() => {
    const intro = document.querySelector<HTMLElement>("programming-club-intro[overlay]:not([mark-only])");
    const start = () => (started.current = performance.now());
    if (!intro?.shadowRoot || intro.hidden) start();
    else intro.addEventListener("intro-complete", start, { once: true });
    return () => intro?.removeEventListener("intro-complete", start);
  }, []);

  useCanvasLoop(
    ref,
    (_, still) => {
      const low = people[0].rating;
      const high = people[people.length - 1].rating;
      let width = 0;
      let height = 0;
      let cell = 8;
      let columns: { member: number; rows: number; color: number }[] = [];
      let colors: string[] = [];
      let dust: { x: number; y: number; speed: number; size: number; color: number; phase: number }[] = [];

      return {
        layout: (_ctx, w, h) => {
          width = w;
          height = h;
          cell = w < 640 ? 6 : w < 1800 ? 8 : 10;
          const style = getComputedStyle(ref.current!);
          colors = CF_RANKS.map((r) => style.getPropertyValue(r.color.slice(4, -1)).trim());
          const count = Math.ceil(w / cell);
          // Beside the words on a wide screen, below them on a narrow one.
          const tallest = Math.floor((w >= 1024 ? h - 130 : Math.min(270, h * 0.4)) / cell);
          dust = Array.from({ length: Math.round(Math.min(110, (w * h) / 9000)) }, () => ({
            x: Math.random() * w,
            y: Math.random() * h,
            speed: 4 + Math.random() * 13,
            size: 1.2 + Math.random() * 2,
            color: Math.floor(Math.random() * 5),
            phase: Math.random() * 6.3,
          }));
          columns = Array.from({ length: count }, (_c, i) => {
            const member = Math.min(people.length - 1, Math.floor((i / count) * people.length));
            const { rating } = people[member];
            // Steeper than the ratings themselves, so that the climb reads as one.
            const share = ((rating - low) / Math.max(1, high - low)) ** 2.1;
            return {
              member,
              rows: Math.max(3, Math.round((0.05 + 0.95 * share) * tallest)),
              color: CF_RANKS.findIndex((r) => r.key === ratingToRank(rating)),
            };
          });
          place.current = (index) => {
            const own = columns.flatMap((c, i) => (c.member === index ? [i] : []));
            const middle = own.length ? own[own.length >> 1] : Math.floor((index / people.length) * count);
            return { x: (middle + 0.5) * cell, y: height - columns[middle].rows * cell };
          };
        },
        draw: (ctx, time) => {
          ctx.clearRect(0, 0, width, height);
          const age = still ? Infinity : started.current === null ? 0 : time - started.current;

          // Dust in the rank colours, drifting up past the towers.
          const seconds = still ? 0 : time / 1000;
          for (const speck of dust) {
            const y = height - ((height - speck.y + seconds * speck.speed) % height);
            ctx.globalAlpha = 0.25 + 0.3 * (1 + Math.sin(seconds * 1.4 + speck.phase));
            ctx.fillStyle = colors[speck.color];
            ctx.fillRect(speck.x + Math.sin(seconds * 0.4 + speck.phase) * 12, y, speck.size, speck.size);
          }
          const sweep = still ? -1 : ((time % SWEEP_MS) / SWEEP_MS) * 1.5 - 0.2;
          const dot = cell * 0.62;
          const paths: Path2D[][] = colors.map(() => LEVELS.map(() => new Path2D()));

          columns.forEach((column, x) => {
            const across = x / columns.length;
            const t = Math.min(1, Math.max(0, (age - across * 900) / RISE_MS));
            const rows = Math.round(column.rows * (1 - (1 - t) ** 4));
            const isPicked = picked.current === column.member;
            const near = Math.max(0, 1 - Math.abs(across - sweep) * 9);
            for (let y = 0; y < rows; y++) {
              const up = (y + 1) / column.rows;
              // Dense at the roof, thinning to scattered windows at the street.
              const density = isPicked
                ? 1.2
                : 0.1 + 0.9 * up ** 1.7 + near * 0.35 + (still ? 0 : 0.09 * Math.sin(time / 900 + x * 1.7 + y * 0.9));
              if (density < DITHER[(y % 4) * 4 + (x % 4)]) continue;
              const level = isPicked || y >= rows - 2 ? 2 : up + near * 0.5 > 0.62 ? 1 : 0;
              paths[column.color][level].rect(x * cell, height - (y + 1) * cell, dot, dot);
            }
          });

          paths.forEach((levels, color) => {
            ctx.fillStyle = colors[color];
            levels.forEach((path, level) => {
              ctx.globalAlpha = LEVELS[level];
              ctx.fill(path);
            });
          });
          ctx.globalAlpha = 1;
          return true;
        },
      };
    },
    24
  );

  const memberAt = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const index = Math.min(people.length - 1, Math.floor((x / box.width) * people.length));
    // Only over a tower, with a little room above the roof.
    return event.clientY - box.top > place.current(index).y - 28 ? index : null;
  };
  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const index = memberAt(event);
    if (index === picked.current) return;
    picked.current = index;
    if (index === null) return setLabel(null);
    const at = place.current(index);
    setLabel({ index, ...at, flip: at.x > event.currentTarget.clientWidth - 200 });
  };
  const leave = () => {
    picked.current = null;
    setLabel(null);
  };

  const shown = label && people[label.index];
  return (
    <div aria-hidden className={cn("absolute inset-0", className)}>
      <canvas
        ref={ref}
        onPointerMove={point}
        onPointerLeave={leave}
        onClick={(event) => {
          const index = memberAt(event as unknown as PointerEvent<HTMLCanvasElement>);
          if (index !== null) router.push(`/profile/${people[index].id}`);
        }}
        className={cn("block size-full touch-pan-y", label && "cursor-pointer")}
      />
      {label && shown && (
        <p
          className="pointer-events-none absolute flex items-baseline gap-2 rounded-control border border-hairline-strong bg-background/90 px-2.5 py-1 text-sm font-medium whitespace-nowrap"
          style={{ left: label.x, top: label.y - 12, transform: `translate(${label.flip ? "-100%" : "-50%"}, -100%)` }}
        >
          {shown.name}
          <span className="font-semibold tabular-nums" style={{ color: `var(--cf-${ratingToRank(shown.rating)})` }}>
            {shown.rating}
          </span>
        </p>
      )}
    </div>
  );
}
