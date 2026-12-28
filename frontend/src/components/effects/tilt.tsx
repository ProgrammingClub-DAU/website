"use client";

import { useRef, type ComponentProps, type PointerEvent } from "react";

import { cn } from "@/lib/utils";

/** Leans towards the pointer, like a card held in the hand. Mouse only. */
export function Tilt({ degrees = 14, className, wrapperClassName, ...props }: ComponentProps<"div"> & { degrees?: number; wrapperClassName?: string }) {
  const card = useRef<HTMLDivElement>(null);
  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || !card.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    card.current.style.transform = `rotateY(${x * degrees}deg) rotateX(${-y * degrees}deg)`;
  };
  return (
    <div
      className={cn("[perspective:900px]", wrapperClassName)}
      onPointerMove={tilt}
      onPointerLeave={() => card.current && (card.current.style.transform = "")}
    >
      <div {...props} ref={card} className={cn("transition-transform duration-200 ease-out motion-reduce:!transform-none", className)} />
    </div>
  );
}
