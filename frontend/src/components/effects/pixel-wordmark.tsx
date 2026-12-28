"use client";

import { useRef, type PointerEvent } from "react";

import { useCanvasLoop } from "@/components/effects/use-canvas-loop";
import { CF_RANKS } from "@/lib/cf-ranks";
import { cn } from "@/lib/utils";

interface Dot {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  color: number;
}

const REACH = 70;

/**
 * Text set in dots that gather when it comes into view and scatter from the
 * pointer. Coloured left to right up the Codeforces ranks.
 *
 * Decoration: whoever renders it also writes the words as real text.
 */
export function PixelWordmark({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const wakeRef = useRef<() => void>(() => {});

  useCanvasLoop(
    ref,
    (wake, still) => {
      wakeRef.current = wake;
      let dots: Dot[] = [];
      let colors: string[] = [];
      let size = 3;
      let width = 0;
      let height = 0;

      return {
        layout: (_, w, h) => {
          const style = getComputedStyle(ref.current!);
          colors = CF_RANKS.map((r) => style.getPropertyValue(r.color.slice(4, -1)).trim());
          if (w === width && h === height) return;
          width = w;
          height = h;

          // Draw the words once, out of sight, and put a dot wherever there is ink.
          const step = Math.max(3.4, w / 260);
          size = step * 0.68;
          const sketch = document.createElement("canvas");
          sketch.width = w;
          sketch.height = h;
          const pen = sketch.getContext("2d", { willReadFrequently: true });
          if (!pen) return;
          pen.font = `800 100px ${style.fontFamily}`;
          const fit = Math.min((w * 0.98) / pen.measureText(text).width, (h * 0.8) / 100);
          pen.font = `800 ${100 * fit}px ${style.fontFamily}`;
          pen.textAlign = "center";
          pen.textBaseline = "middle";
          pen.fillText(text, w / 2, h / 2);
          const ink = pen.getImageData(0, 0, sketch.width, sketch.height);

          dots = [];
          for (let y = step / 2; y < h; y += step) {
            for (let x = step / 2; x < w; x += step) {
              if (ink.data[(Math.floor(y) * ink.width + Math.floor(x)) * 4 + 3] < 130) continue;
              dots.push({
                homeX: x,
                homeY: y,
                x: still ? x : x + (Math.random() - 0.5) * 260,
                y: still ? y : y + (Math.random() - 0.5) * h * 1.6,
                vx: 0,
                vy: 0,
                color: Math.min(colors.length - 1, Math.floor((x / w) * colors.length)),
              });
            }
          }
        },
        draw: (ctx) => {
          ctx.clearRect(0, 0, width, height);
          let moving = false;
          const at = pointer.current;
          for (let c = 0; c < colors.length; c++) {
            ctx.fillStyle = colors[c];
            ctx.beginPath();
            for (const dot of dots) {
              if (dot.color !== c) continue;
              if (!still) {
                dot.vx = (dot.vx + (dot.homeX - dot.x) * 0.035) * 0.84;
                dot.vy = (dot.vy + (dot.homeY - dot.y) * 0.035) * 0.84;
                if (at) {
                  const dx = dot.x - at.x;
                  const dy = dot.y - at.y;
                  const distance = Math.hypot(dx, dy) || 1;
                  if (distance < REACH) {
                    const push = ((REACH - distance) / REACH) * 2.6;
                    dot.vx += (dx / distance) * push;
                    dot.vy += (dy / distance) * push;
                  }
                }
                dot.x += dot.vx;
                dot.y += dot.vy;
                if (Math.abs(dot.vx) + Math.abs(dot.vy) > 0.02) moving = true;
              }
              ctx.rect(dot.x - size / 2, dot.y - size / 2, size, size);
            }
            ctx.fill();
          }
          return moving;
        },
      };
    },
    60
  );

  const follow = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
    wakeRef.current();
  };

  return (
    <canvas
      ref={ref}
      aria-hidden
      onPointerMove={follow}
      onPointerLeave={() => {
        pointer.current = null;
        wakeRef.current();
      }}
      className={cn("block w-full touch-pan-y font-heading", className)}
    />
  );
}
