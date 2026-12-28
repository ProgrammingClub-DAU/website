"use client";

import { useEffect, useEffectEvent } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Runs `open` when the address asks for it, as in /admin?tab=events&new=1, then
 * takes the request out of the address so going back does not repeat it.
 */
export function useArrival(param: string, open: () => void) {
  const wanted = useSearchParams().has(param);
  const onArrival = useEffectEvent(open);
  useEffect(() => {
    if (!wanted) return;
    onArrival();
    const url = new URL(window.location.href);
    url.searchParams.delete(param);
    window.history.replaceState(null, "", url.pathname + url.search);
  }, [wanted, param]);
}
