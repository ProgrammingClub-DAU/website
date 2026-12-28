"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** A count beside the label. */
  count?: number;
  disabled?: boolean;
  /** Why it is disabled, on hover. */
  title?: string;
}

/**
 * Pick one of a few. The single control for this across the site: platform,
 * period, role and status filters all use it, so they all work the same way.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What is being chosen, for screen readers. */
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "no-scrollbar relative inline-flex max-w-full gap-0.5 overflow-x-auto rounded-control border border-border bg-surface p-0.5",
        className
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={option.disabled}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-3 text-meta font-medium whitespace-nowrap transition-colors focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40",
              active ? "bg-surface-3 text-foreground" : "text-fg-muted hover:text-foreground"
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={cn("tabular-nums", active ? "text-fg-muted" : "text-fg-subtle")}>{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
