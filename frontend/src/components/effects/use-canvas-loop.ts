"use client";

import { useEffect, type RefObject } from "react";

export interface CanvasScene {
  /** Called on mount, and again when the size or the theme changes. */
  layout: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  /** Draws one frame. Return false when nothing will move until `wake` is called. */
  draw: (ctx: CanvasRenderingContext2D, time: number) => boolean;
}

/**
 * Runs a small canvas animation without costing the page anything it does not
 * need to: nothing runs off screen or in a hidden tab, frames are capped, and
 * with reduced motion exactly one still frame is drawn.
 */
export function useCanvasLoop(
  ref: RefObject<HTMLCanvasElement | null>,
  makeScene: (wake: () => void, still: boolean) => CanvasScene,
  fps: number
) {
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = 0;
    let onScreen = false;
    let ready = false;

    const tick = (time: number) => {
      frame = 0;
      if (!onScreen || document.hidden) return;
      if (time - last < 1000 / fps - 2) {
        frame = requestAnimationFrame(tick);
        return;
      }
      last = time;
      if (scene.draw(ctx, time) && !still) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame && ready) frame = requestAnimationFrame(tick);
    };
    const scene = makeScene(wake, still);

    const layout = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      scene.layout(ctx, width, height);
      ready = true;
      wake();
    };

    const size = new ResizeObserver(layout);
    size.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      wake();
    });
    visibility.observe(canvas);
    const theme = new MutationObserver(layout);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", wake);

    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      visibility.disconnect();
      theme.disconnect();
      document.removeEventListener("visibilitychange", wake);
    };
    // The scene is made once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
