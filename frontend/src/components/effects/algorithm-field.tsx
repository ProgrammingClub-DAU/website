"use client";

import { useRef } from "react";

import { useCanvasLoop } from "@/components/effects/use-canvas-loop";
import { ALGORITHMS, type Algorithm, type AlgorithmKey, type Grid } from "@/lib/algorithms";
import { cn } from "@/lib/utils";

/** What each shade in lib/algorithms.ts looks like: a token, and how strongly. */
const PALETTE: [token: string, alpha: number][] = [
  ["--foreground", 0],
  ["--foreground", 0.1],
  ["--primary", 0.3],
  ["--primary", 0.8],
  ["--medal", 1],
  ["--cf-newbie", 0.55],
  ["--cf-pupil", 0.7],
  ["--cf-specialist", 0.75],
  ["--cf-expert", 0.85],
  ["--cf-candidate", 0.95],
];
const HOLD_MS = 3200;

/** An algorithm at work in pixels. Decoration; runs again once it has finished. */
export function AlgorithmField({ algorithm, className }: { algorithm: AlgorithmKey; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { pace, run }: Algorithm = ALGORITHMS[algorithm];

  useCanvasLoop(
    ref,
    (_, still) => {
      const cell = 10;
      let cols = 0;
      let rows = 0;
      let width = 0;
      let height = 0;
      let colors: string[] = [];
      let grid: Grid = new Uint8Array(0);
      let steps: Generator<void> | null = null;
      let due = 0;
      let doneAt = 0;

      const restart = () => {
        grid = new Uint8Array(cols * rows);
        steps = run(grid, cols, rows);
        doneAt = 0;
      };

      return {
        layout: (_ctx, w, h) => {
          const style = getComputedStyle(ref.current!);
          colors = PALETTE.map(([token]) => style.getPropertyValue(token).trim());
          if (w === width && h === height) return;
          width = w;
          height = h;
          cols = Math.max(8, Math.floor(w / cell));
          rows = Math.max(8, Math.floor(h / cell));
          restart();
          // Someone who has asked for less motion gets a frame from partway through.
          if (still) for (let i = 0; i < pace(cols * rows, cols) * 90; i++) steps?.next();
        },
        draw: (ctx, time) => {
          if (doneAt && time - doneAt > HOLD_MS) restart();
          if (!doneAt && !still) {
            for (due += pace(cols * rows, cols); due >= 1; due--) {
              if (steps?.next().done) {
                doneAt = time;
                due = 0;
                break;
              }
            }
          }
          ctx.clearRect(0, 0, width, height);
          const left = width - cols * cell;
          for (let shade = 1; shade < PALETTE.length; shade++) {
            ctx.beginPath();
            let any = false;
            for (let i = grid.indexOf(shade); i !== -1; i = grid.indexOf(shade, i + 1)) {
              any = true;
              ctx.rect(left + (i % cols) * cell, Math.floor(i / cols) * cell, cell - 3, cell - 3);
            }
            if (!any) continue;
            ctx.globalAlpha = PALETTE[shade][1];
            ctx.fillStyle = colors[shade];
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          return true;
        },
      };
    },
    24
  );

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none", className)} />;
}
