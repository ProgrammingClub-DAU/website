import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { AlgorithmField } from "@/components/effects/algorithm-field";
import { Decode } from "@/components/effects/decode";
import { ALGORITHMS, type AlgorithmKey } from "@/lib/algorithms";
import { rankColor, type CfRankKey } from "@/lib/cf-ranks";
import type { Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

export function Section({ children, className, hue }: { children: ReactNode; className?: string; hue?: Hue }) {
  return (
    <section data-hue={hue} className={cn("container-page", className)}>
      {children}
    </section>
  );
}

/**
 * How every page opens: its name, one line on what it is for, and the actions
 * that belong to the whole page. The name matches the link that led here.
 */
export function PageHeader({
  title,
  description,
  actions,
  back,
  algorithm,
  rule,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** The page this one belongs to. */
  back?: { href: string; label: string };
  /** What runs in pixels behind the header. One per section of the site. */
  algorithm?: AlgorithmKey;
  /** With "rule30": the cellular automaton to run instead, by its number. */
  rule?: number;
  /** Tabs or filters, under the description. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("relative isolate", algorithm && "header-ground mb-16")}>
      {algorithm && (
        <>
          <AlgorithmField algorithm={algorithm} rule={rule} className={cn("header-field absolute -z-10", back && "header-field-quiet")} />
          <p aria-hidden className="absolute right-4 bottom-2.5 -z-10 hidden rounded-sm bg-ground/85 px-1.5 text-xs text-fg-muted md:block">
            Running: {rule === undefined ? ALGORITHMS[algorithm].name : `Rule ${rule}`}
          </p>
        </>
      )}
      <div className={cn("container-page pt-8 pb-8 md:pt-12", algorithm && (back ? "md:pt-10 md:pb-12" : "md:pt-16 md:pb-16"), className)}>
      {back && (
        <Link
          href={back.href}
          className="mb-4 inline-flex items-center gap-1.5 rounded-control text-sm font-medium text-fg-muted transition-colors hover:text-foreground"
        >
          <ArrowRight className="size-4 rotate-180" aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0">
          <h1 className="font-heading text-[clamp(2rem,4.5vw,3rem)] leading-[1.05] font-medium tracking-[-0.02em] text-balance">
            {typeof title === "string" ? <Decode text={title} /> : title}
          </h1>
          {description && (
            <p className="mt-3 max-w-[62ch] text-body text-fg-muted text-pretty md:text-base">{description}</p>
          )}
        </div>
        {actions && <div className="-m-2 flex flex-wrap items-center gap-2 rounded-panel bg-ground/90 p-2">{actions}</div>}
      </div>
      {children && <div className="mt-6">{children}</div>}
      </div>
    </header>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: { href: string; label: string };
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-8 gap-y-3", className)}>
      <div className="min-w-0">
        <h2 className="font-heading text-[clamp(1.5rem,2.8vw,2rem)] leading-tight font-medium tracking-[-0.015em] text-balance">
          {title}
        </h2>
        {description && <p className="mt-2 max-w-[60ch] text-body text-fg-muted text-pretty">{description}</p>}
      </div>
      {action && <TextLink href={action.href}>{action.label}</TextLink>}
    </div>
  );
}

/** A link that stands on its own, outside a sentence. */
export function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline",
        className
      )}
    >
      {children}
    </Link>
  );
}

/** A Codeforces rank colour, as a small dot beside a name or rating. */
export function RankDot({ rank, size = 8, className }: { rank: CfRankKey; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("block shrink-0 rounded-full", className)}
      style={{ width: size, height: size, background: rankColor(rank) }}
    />
  );
}
