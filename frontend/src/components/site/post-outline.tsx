"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

interface Heading {
  id: string;
  text: string;
  minor: boolean;
}

/**
 * The headings of the post with this id, with the one being read marked. Read from
 * the page itself, so it can only list what is there. Nothing for a short post.
 */
export function PostOutline({ of }: { of: string }) {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const found = [...document.querySelectorAll<HTMLElement>(`#${of} :is(h2, h3)[id]`)];
    // Posts use levels loosely. Only a post built on its upper level has a lower one.
    const nested = found[0]?.tagName === "H2" && found.filter((h) => h.tagName === "H2").length > 1;
    setHeadings(found.map((h) => ({ id: h.id, text: h.textContent ?? "", minor: nested && h.tagName === "H3" })));

    let frame = 0;
    const update = () => {
      frame = 0;
      // The last heading that has gone past the top third of the window.
      const passed = found.filter((h) => h.getBoundingClientRect().top < window.innerHeight / 3);
      setCurrent((passed.at(-1) ?? found[0])?.id ?? null);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [of]);

  if (headings.length < 3) return null;
  return (
    <nav aria-label="In this post" className="sticky top-24 max-h-[calc(100dvh-8rem)] overflow-y-auto">
      <p className="mb-3 text-sm font-semibold">In this post</p>
      <ul className="border-l border-hairline text-sm">
        {headings.map(({ id, text, minor }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={current === id ? "location" : undefined}
              className={cn(
                "-ml-px block border-l-2 py-1.5 pr-1 leading-snug text-pretty transition-colors",
                minor ? "pl-7" : "pl-4",
                current === id ? "border-action font-semibold text-foreground" : "border-transparent text-fg-muted hover:text-foreground"
              )}
            >
              {text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
