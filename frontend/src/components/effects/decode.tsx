"use client";

import { useEffect, useRef } from "react";

const GLYPHS = "01<>{}[]()+-*/%=&|^!?#$;:";
/** Letters turned at once. */
const WINDOW = 5;
const STEP_MS = 26;

/**
 * Text that a cursor runs through once: a few letters at a time turn to symbols
 * and back. Runs as it comes on screen, and again when the pointer lands on it.
 *
 * The words are in the page from the start and keep their width throughout, so
 * nothing waits for this and nothing moves. Off with reduced motion.
 */
export function Decode({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;

    const run = () => {
      if (timer) return;
      // One box per letter while it runs, plain text again after.
      const letters = [...text].map((letter) => {
        const box = document.createElement("span");
        box.textContent = letter;
        return box;
      });
      el.replaceChildren(...letters);
      let head = 0;
      timer = window.setInterval(() => {
        for (let i = Math.max(0, head - WINDOW - 1); i <= head && i < letters.length; i++) {
          const lit = i > head - WINDOW && text[i] !== " ";
          letters[i].className = lit ? "decode-letter" : "";
          if (lit) letters[i].dataset.glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
        if (head++ > letters.length + WINDOW) stop();
      }, STEP_MS);
    };
    const stop = () => {
      window.clearInterval(timer);
      timer = 0;
      el.textContent = text;
    };

    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      run();
    });
    seen.observe(el);
    el.addEventListener("pointerenter", run);
    return () => {
      seen.disconnect();
      el.removeEventListener("pointerenter", run);
      if (timer) stop();
    };
  }, [text]);

  // Edited by hand above, so a new text gets a new element rather than an update.
  return (
    <span ref={ref} key={text}>
      {text}
    </span>
  );
}
