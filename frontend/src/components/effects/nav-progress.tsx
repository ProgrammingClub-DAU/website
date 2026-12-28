"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** After this long something went wrong, and the bar would only mislead. */
const GIVE_UP_MS = 25_000;

/**
 * Pixels filling the top edge from a click on a link until the page it asked for is
 * up. Pages come from the server, which can take a moment, and until then nothing
 * else on screen would say that the click was noticed.
 */
export function NavProgress() {
  const shown = `${usePathname()}?${useSearchParams()}`;
  const [state, setState] = useState<"idle" | "running" | "done">("idle");

  useEffect(() => {
    let timer = 0;
    const start = (event: Event) => {
      const here = window.location;
      const to = new URL((event as CustomEvent<string>).detail, here.href);
      // Only a place on this page, or a page that was ready and is already up.
      if (to.pathname + to.search === here.pathname + here.search) return;
      setState("running");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setState("idle"), GIVE_UP_MS);
    };
    window.addEventListener("page-asked-for", start);
    return () => {
      window.removeEventListener("page-asked-for", start);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    setState((s) => (s === "running" ? "done" : s));
  }, [shown]);

  useEffect(() => {
    if (state !== "done") return;
    const timer = window.setTimeout(() => setState("idle"), 350);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (state === "idle") return null;
  return (
    <div aria-hidden className="nav-progress" data-state={state}>
      <span />
    </div>
  );
}
