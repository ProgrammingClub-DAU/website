import type { ReactNode } from "react";

import { hueFor } from "@/lib/hues";
import { cn } from "@/lib/utils";

export type Tone = "neutral" | "ok" | "warn" | "bad" | "info" | "primary";

const TONES: Record<Tone, string> = {
  neutral: "bg-surface-3 text-fg-muted",
  ok: "bg-ok/12 text-ok",
  warn: "bg-warn/12 text-warn",
  bad: "bg-bad/12 text-bad",
  info: "bg-info/12 text-info",
  primary: "bg-primary/12 text-primary",
};

/** A short state beside something: a status, a role, a kind. */
export function Pill({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/** A post's topic. The same topic is the same colour everywhere. */
export function TagPill({ children }: { children: string }) {
  return (
    <span data-hue={hueFor(children)} className="contents">
      <Pill tone="primary">{children}</Pill>
    </span>
  );
}
