"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

const RUN_MS = 1100;
/** 1540 stays as it is, as ratings are written; 12,400 gets its comma. */
const format = new Intl.NumberFormat("en-IN", { useGrouping: "min2" }).format;

/**
 * A number that counts up when it first comes on screen, and from its old value
 * to the new one when it changes. The server sends the real number, so it is there
 * without JavaScript too.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = format(value);
      return;
    }
    let frame = 0;
    const from = shown.current;
    el.textContent = format(from);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / RUN_MS));
        shown.current = Math.round(from + (value - from) * (1 - (1 - t) ** 4));
        el.textContent = format(shown.current);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {format(value)}
    </span>
  );
}
