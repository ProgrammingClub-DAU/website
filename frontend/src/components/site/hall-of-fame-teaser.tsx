import Image from "next/image";
import Link from "next/link";

import { Tilt } from "@/components/effects/tilt";
import { Section, SectionHeader } from "@/components/site/primitives";
import { getPublicHallOfFame } from "@/lib/public-data";
import { cn, formatDay } from "@/lib/utils";
import type { HallOfFameEntry } from "@/types/api";

/**
 * The latest Hall of Fame entries. Renders nothing when there are none or the
 * backend cannot be reached; the full page is where that gets explained.
 */
export async function HallOfFameTeaser({ title = "Hall of Fame" }: { title?: string }) {
  let entries: HallOfFameEntry[];
  try {
    entries = (await getPublicHallOfFame()).slice(0, 3);
  } catch {
    return null;
  }
  if (entries.length === 0) return null;

  // One entry gets the whole width; a lone card in a three-column row looks unfinished.
  const alone = entries.length === 1;

  return (
    <Section hue="gold" className="reveal pt-20">
      <SectionHeader title={title} action={{ href: "/hall-of-fame", label: "See every entry" }} />
      <ul className={cn("mt-7 grid gap-x-6 gap-y-9", !alone && "sm:grid-cols-2 lg:grid-cols-3")}>
        {entries.map((entry) => (
          <li
            key={entry.id}
            className={cn("group relative", alone && "grid items-center gap-x-12 gap-y-5 md:grid-cols-[1.2fr_1fr]")}
          >
            {entry.photos[0] && (
              <Tilt
                degrees={8}
                wrapperClassName={alone ? undefined : "mb-4"}
                className="relative aspect-[3/2] overflow-hidden rounded-panel bg-surface-2"
              >
                <Image
                  src={entry.photos[0].imageUrl}
                  alt=""
                  fill
                  sizes={alone ? "(min-width: 768px) 55vw, 100vw" : "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"}
                  className="object-cover"
                />
              </Tilt>
            )}
            <div>
            <p className="text-meta font-semibold text-primary">{formatDay(entry.achievedOn, { month: "long", year: "numeric" })}</p>
            <h3
              className={cn(
                "mt-1 leading-snug text-pretty group-hover:underline group-hover:underline-offset-4",
                alone ? "font-heading text-2xl font-medium md:text-3xl" : "text-lead font-medium"
              )}
            >
              <Link href={`/hall-of-fame/${entry.id}`} className="after:absolute after:inset-0">
                {entry.heading}
              </Link>
            </h3>
            {entry.subheading && <p className="mt-1.5 line-clamp-2 text-sm text-fg-muted">{entry.subheading}</p>}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
