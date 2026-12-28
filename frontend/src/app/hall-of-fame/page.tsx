import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { PageHeader, Section, TextLink } from "@/components/site/primitives";
import { Notice } from "@/components/ui/notice";
import { getPublicHallOfFame } from "@/lib/public-data";
import { cn, formatDay } from "@/lib/utils";
import type { HallOfFameEntry } from "@/types/api";

export const metadata: Metadata = {
  title: "Hall of Fame",
  description: "ICPC standings, contest wins, and milestones the Programming Club @ DAU keeps a record of.",
};

// An entry an admin adds this morning has to be here without a redeploy.
export const dynamic = "force-dynamic";

export default async function HallOfFamePage() {
  let entries: HallOfFameEntry[] | null = null;
  try {
    entries = await getPublicHallOfFame();
  } catch (error) {
    // Said on the page too: an unreachable backend must not read as a club with
    // no achievements.
    console.error("Hall of Fame page: could not load entries:", error);
  }

  return (
    <>
      <PageHeader algorithm="pascal" title="Hall of Fame" description="ICPC standings, contest wins and club milestones, newest first." />

      <Section>
        {entries === null ? (
          <Notice tone="error" title="Could not load the Hall of Fame">
            The server may be waking up. Reload in a few seconds.
          </Notice>
        ) : entries.length === 0 ? (
          <Notice title="No results recorded yet">They appear here as the committee adds them.</Notice>
        ) : (
          <ul className="space-y-12 md:space-y-16">
            {entries.map((entry, i) => (
              <Entry key={entry.id} entry={entry} priority={i === 0} tilt={i % 2 === 0 ? "left" : "right"} />
            ))}
          </ul>
        )}

        <p className="mt-16 border-t border-hairline pt-6 text-body text-fg-muted">
          Have a result that belongs here? Send it to the committee with a link to the official ranklist.{" "}
          <TextLink href="/members" className="text-body">
            Contact the committee
          </TextLink>
        </p>
      </Section>
    </>
  );
}

function Entry({ entry, priority, tilt }: { entry: HallOfFameEntry; priority: boolean; tilt: "left" | "right" }) {
  const photo = entry.photos[0];
  return (
    <li className="group relative grid items-center gap-x-14 gap-y-8 md:grid-cols-2">
      {photo && (
        <div
          className={cn(
            // A print on the page, set down a little crooked. It straightens when pointed at.
            "rounded-sm bg-white p-2.5 pb-9 shadow-float transition-transform duration-300 group-hover:rotate-0 sm:p-3 sm:pb-11",
            tilt === "left" ? "-rotate-[1.4deg]" : "rotate-[1.4deg]"
          )}
        >
          <div className="relative aspect-[3/2] overflow-hidden bg-surface-2">
          <Image
            src={photo.imageUrl}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
          </div>
        </div>
      )}
      <div className={photo ? undefined : "max-w-3xl md:col-span-2"}>
        <p className="text-sm text-fg-muted">{formatDay(entry.achievedOn)}</p>
        <h2 className="mt-1.5 font-heading text-[clamp(1.375rem,2.6vw,1.875rem)] leading-tight font-medium tracking-[-0.015em] text-pretty group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">
          <Link href={`/hall-of-fame/${entry.id}`} className="after:absolute after:inset-0 after:rounded-panel">
            {entry.heading}
          </Link>
        </h2>
        {entry.subheading && <p className="mt-2 text-body font-medium text-pretty">{entry.subheading}</p>}
        {entry.details && (
          <p className="mt-3 line-clamp-4 text-body whitespace-pre-line text-fg-muted text-pretty">{entry.details}</p>
        )}
      </div>
    </li>
  );
}
