"use client";

import type { ComponentProps, PointerEvent } from "react";

import { cn } from "@/lib/utils";

/** A panel with a soft light that follows the pointer. */
export function Spotlight({ className, children, ...props }: ComponentProps<"div">) {
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--x", `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty("--y", `${event.clientY - box.top}px`);
  };
  return (
    <div {...props} onPointerMove={move} className={cn("spotlight relative isolate overflow-hidden", className)}>
      {children}
    </div>
  );
}
