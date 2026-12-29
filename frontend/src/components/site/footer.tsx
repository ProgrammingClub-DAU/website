import Image from "next/image";
import Link from "next/link";

import { moreNavItems, primaryNavItems, site, type NavItem } from "@/lib/site";

const linkClass = "rounded-sm text-sm text-fg-muted transition-colors hover:text-primary";

function Column({ heading, items }: { heading: string; items: readonly NavItem[] }) {
  return (
    <div>
      <h2 className="text-sm font-semibold">{heading}</h2>
      <ul className="mt-3 space-y-2.5">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} data-hue={item.hue} className={linkClass}>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  return (
    // "dark" here on purpose: the footer is the club's navy in both themes.
    <footer className="dark mt-20 bg-surface text-foreground">
      <div aria-hidden className="spectrum" />
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-10 py-12 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <div className="flex items-center gap-2.5">
            <Image src="/logo-mark.png" alt="" width={36} height={36} className="size-9 rounded-full" />
            <p className="font-heading text-body font-medium tracking-tight">
              {site.name} <span className="font-medium text-fg-muted">{site.suffix}</span>
            </p>
          </div>
          <p className="mt-3 max-w-[34ch] text-sm leading-6 text-fg-muted">{site.tagline}</p>
        </div>
        <Column heading="Compete" items={primaryNavItems} />
        <Column heading="Club" items={moreNavItems} />
        <div className="col-span-2 lg:col-span-1">
          <h2 className="text-sm font-semibold">Elsewhere</h2>
          <ul className="mt-3 flex gap-x-6 gap-y-2.5 lg:flex-col">
            <li>
              <a href={site.github} className={linkClass} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </li>
            <li>
              <Link href="/privacy" className={linkClass}>
                Privacy
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
