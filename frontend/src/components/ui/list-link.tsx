"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A link for long lists. A plain Link fetches its page as soon as it scrolls into
 * view, which on a list of fifty members is fifty requests and a stutter. This one
 * waits until the pointer or the keyboard reaches it.
 */
export function ListLink({ onMouseEnter, onFocus, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [wanted, setWanted] = useState(false);
  return (
    <Link
      {...props}
      prefetch={wanted ? null : false}
      onMouseEnter={(event) => {
        setWanted(true);
        onMouseEnter?.(event);
      }}
      onFocus={(event) => {
        setWanted(true);
        onFocus?.(event);
      }}
    />
  );
}
