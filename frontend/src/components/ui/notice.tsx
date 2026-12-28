import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A place with nothing to show, or something that failed to load. Says which,
 * and what to do about it.
 */
export function Notice({
  title,
  children,
  action,
  tone = "empty",
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: "empty" | "error";
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "rounded-panel border px-6 py-10 text-center",
        tone === "error" ? "border-bad/40 bg-bad/5" : "border-dashed border-border",
        className
      )}
    >
      <p className="text-body font-semibold text-foreground">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-[52ch] text-sm text-fg-muted text-pretty">{children}</div>}
      {action && <div className="mt-5 flex justify-center gap-3">{action}</div>}
    </div>
  );
}

/** A placeholder block while something loads. Size it like what replaces it. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-control bg-surface-2", className)} />;
}
