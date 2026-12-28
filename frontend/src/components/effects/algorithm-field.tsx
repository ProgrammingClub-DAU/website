"use client";

import { useEffect, useRef } from "react";

import { useCanvasLoop } from "@/components/effects/use-canvas-loop";
import { ALGORITHMS, automaton, GOLD, type Algorithm, type AlgorithmKey, type Grid } from "@/lib/algorithms";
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
const CELL = 10;
/** How long a cell stays lit after the pointer has left it. */
const TRAIL_MS = 700;
/** A click's ring: how fast it grows, in cells a second, and for how long. */
const RING_SPEED = 55;
const RING_MS = 750;

/**
 * An algorithm at work in pixels, behind the element this is placed in. Runs again
 * once it has finished. Cells light up under the pointer, and a click anywhere that
 * is not a control sends out a ring and starts it over. Decoration only.
 */
export function AlgorithmField({
  algorithm,
  rule,
  className,
}: {
  algorithm: AlgorithmKey;
  /** Runs this cellular automaton instead. */
  rule?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { pace, run }: Algorithm = rule === undefined ? ALGORITHMS[algorithm] : automaton(rule);
  const pointer = useRef({ trail: new Map<number, number>(), touched: new Set<number>(), cols: 0, left: 0, click: null as [number, number] | null });

  useEffect(() => {
    const canvas = ref.current;
    const area = canvas?.parentElement;
    if (!canvas || !area) return;
    const at = (event: PointerEvent | MouseEvent): [number, number] => {
      const box = canvas.getBoundingClientRect();
      return [Math.floor((event.clientX - box.left - pointer.current.left) / CELL), Math.floor((event.clientY - box.top) / CELL)];
    };
    const move = (event: PointerEvent) => {
      const { trail, touched, cols } = pointer.current;
      const [x, y] = at(event);
      if (event.pointerType !== "mouse" || x < 0 || x >= cols || y < 0) return;
      trail.set(y * cols + x, performance.now());
      touched.add(y * cols + x);
    };
    const click = (event: MouseEvent) => {
      if (!(event.target as Element).closest("a, button, input, select, label, dialog")) pointer.current.click = at(event);
    };
    area.addEventListener("pointermove", move);
    area.addEventListener("click", click);
    return () => {
      area.removeEventListener("pointermove", move);
      area.removeEventListener("click", click);
    };
  }, []);

  useCanvasLoop(
    ref,
    (_, still) => {
      const cell = CELL;
      let cols = 0;
      let rows = 0;
      let width = 0;
      let height = 0;
      let colors: string[] = [];
      let grid: Grid = new Uint8Array(0);
      let steps: Generator<void> | null = null;
      let due = 0;
      let doneAt = 0;
      let ring: { x: number; y: number; from: number } | null = null;
      const { trail, touched } = pointer.current;

      const restart = () => {
        grid = new Uint8Array(cols * rows);
        steps = run(grid, cols, rows, touched);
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
          Object.assign(pointer.current, { cols, left: w - cols * cell });
          trail.clear();
          restart();
          // Someone who has asked for less motion gets a frame from partway through.
          if (still) for (let i = 0; i < pace(cols * rows, cols) * 90; i++) steps?.next();
        },
        draw: (ctx, time) => {
          const { click } = pointer.current;
          if (click && !still) {
            pointer.current.click = null;
            ring = { x: click[0], y: click[1], from: time };
            restart();
          }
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
          const light = (x: number, y: number, alpha: number) => {
            ctx.globalAlpha = alpha;
            ctx.fillRect(left + x * cell, y * cell, cell - 3, cell - 3);
          };
          ctx.fillStyle = colors[GOLD];
          for (const [i, since] of trail) {
            const age = (time - since) / TRAIL_MS;
            if (age >= 1) trail.delete(i);
            else light(i % cols, Math.floor(i / cols), 1 - Math.max(0, age));
          }
          if (ring) {
            const age = (time - ring.from) / RING_MS;
            const radius = age * (RING_MS / 1000) * RING_SPEED;
            for (let turn = 0, points = Math.ceil(radius * 6); turn < points; turn++) {
              const angle = (turn / points) * Math.PI * 2;
              light(ring.x + Math.round(Math.cos(angle) * radius), ring.y + Math.round(Math.sin(angle) * radius), 1 - age);
            }
            if (age >= 1) ring = null;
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
