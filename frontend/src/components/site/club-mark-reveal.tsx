"use client";

import { useEffect, useRef } from "react";

const SCRIPT_SRC = "/club-intro.js";

/**
 * The club mark drawing itself, played from the navbar logo.
 *
 * Mounted only while playing. The element's script is fetched on the first play
 * rather than on every page, since most visits never use it.
 */
export function ClubMarkReveal({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!document.querySelector(`script[src="${SCRIPT_SRC}"]`)) {
      const script = document.createElement("script");
      script.src = SCRIPT_SRC;
      document.head.append(script);
    }

    // Fires for every ending the component has: finished, Escape, reduced motion.
    const element = ref.current;
    element?.addEventListener("intro-complete", onClose);

    // If the script never arrives there is nothing to end it, so end it here.
    const bail = window.setTimeout(() => {
      if (!customElements.get("programming-club-intro")) onClose();
    }, 4000);

    return () => {
      element?.removeEventListener("intro-complete", onClose);
      window.clearTimeout(bail);
    };
  }, [onClose]);

  return <programming-club-intro ref={ref} overlay="" mark-only="" for="main" />;
}
