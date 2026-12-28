import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * A row of links that act as tabs. Links rather than client-side tabs, so each
 * has its own address and works without JavaScript.
 */
export function LinkTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: { href: string; label: string; current: boolean }[];
}) {
  return (
    <nav aria-label={label} className="no-scrollbar flex gap-6 overflow-x-auto border-b border-hairline">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.current ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 pt-1 pb-3 text-body font-semibold whitespace-nowrap transition-colors focus-visible:-outline-offset-2",
            tab.current ? "border-primary text-foreground" : "border-transparent text-fg-muted hover:text-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function GalleryTabs({ active }: { active: "events" | "batches" }) {
  return (
    <LinkTabs
      label="Gallery sections"
      tabs={[
        { href: "/gallery", label: "Events and results", current: active === "events" },
        { href: "/gallery/batches", label: "Batches", current: active === "batches" },
      ]}
    />
  );
}
