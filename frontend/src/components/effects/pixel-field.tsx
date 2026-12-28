"use client";

import { useRef } from "react";

import { useCanvasLoop } from "@/components/effects/use-canvas-loop";
import { cn } from "@/lib/utils";

const CELL = 10;
const DOT = 5;
/** The classic 4×4 ordered-dither matrix. It is what turns a smooth field into this pattern of dots. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

/** Slow clouds of dithered pixels behind the sign-in screens. Decoration only. */
export function PixelField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useCanvasLoop(
    ref,
    () => {
      let width = 0;
      let height = 0;
      let color = "";
      return {
        layout: (_, w, h) => {
          width = w;
          height = h;
          color = getComputedStyle(ref.current!).color;
        },
        draw: (ctx, time) => {
          const t = time / 9000;
          ctx.clearRect(0, 0, width, height);
          ctx.fillStyle = color;
          ctx.beginPath();
          for (let row = 0; row * CELL < height; row++) {
            for (let col = 0; col * CELL < width; col++) {
              const x = col / 17;
              const y = row / 13;
              const cloud =
                Math.sin(x * 0.9 + t * 1.7) +
                Math.sin(y * 1.3 - t) +
                Math.sin((x + y) * 0.8 + Math.sin(y * 0.7 + t) * 1.6) +
                Math.sin(Math.hypot(x - 3, y - 2) * 1.4 - t * 1.3);
              if (cloud / 5.2 - 0.02 > DITHER[(row % 4) * 4 + (col % 4)]) ctx.rect(col * CELL, row * CELL, DOT, DOT);
            }
          }
          ctx.fill();
          return true;
        },
      };
    },
    14
  );

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 size-full text-primary/60", className)} />;
}
