"use client";

import type { ComponentProps, PointerEvent } from "react";

import { cn } from "@/lib/utils";

function follow(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--x", `${event.clientX - box.left}px`);
  event.currentTarget.style.setProperty("--y", `${event.clientY - box.top}px`);
}

/** A panel with a soft light, on its face and its edge, that follows the pointer. */
export function Spotlight({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} onPointerMove={follow} className={cn("spotlight relative isolate overflow-hidden", className)} />;
}

/** The same light for a list, showing only while the pointer is over it. */
export function SpotlightList({ className, ...props }: ComponentProps<"ul">) {
  return <ul {...props} onPointerMove={follow} className={cn("spotlight spotlight-quiet relative isolate overflow-hidden", className)} />;
}
