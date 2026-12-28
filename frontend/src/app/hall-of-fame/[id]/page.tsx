/**
 * One Hall of Fame entry.
 *
 * Where a gallery photo of an achievement leads, and where a timeline card
 * opens: the full write-up, every link, and every photo.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { PhotoGrid } from "@/components/site/photo-grid";
import { PageHeader, Section } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { getPublicHallOfFameEntry } from "@/lib/public-data";
import { formatDay } from "@/lib/utils";
import type { HallOfFameEntry } from "@/types/api";

export const dynamic = "force-dynamic";

async function loadEntry(id: string): Promise<HallOfFameEntry | null> {
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) return null;
  // Null only when the backend says there is no such entry; other failures go
  // to the error page instead of a false "not found".
  return getPublicHallOfFameEntry(numeric);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const entry = await loadEntry((await params).id);
  if (!entry) return { title: "Not found" };
  return {
    title: entry.heading,
    description: entry.subheading ?? entry.details?.slice(0, 160) ?? "A Programming Club @ DAU achievement.",
  };
}

export default async function HallOfFameEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const entry = await loadEntry((await params).id);
  if (!entry) notFound();

  const date = formatDay(entry.achievedOn);

  return (
    <>
      <PageHeader
        algorithm="pascal"
        back={{ href: "/hall-of-fame", label: "Hall of Fame" }}
        title={entry.heading}
        description={
          <>
            {entry.subheading && <span className="block font-medium text-foreground">{entry.subheading}</span>}
            <span className="block">{date}</span>
          </>
        }
      >
        {entry.links.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {entry.links.map((link) => (
              <li key={link.url}>
                <Button asChild variant="outline" size="sm">
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    {link.label} <ExternalLink aria-hidden />
                  </a>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </PageHeader>

      <Section className="space-y-10">
        {entry.details && (
          <p className="max-w-[68ch] text-base leading-7 whitespace-pre-line text-pretty">{entry.details}</p>
        )}
        <PhotoGrid
          photos={entry.photos.map((photo) => ({
            id: photo.id,
            imageUrl: photo.imageUrl,
            caption: photo.caption,
            title: entry.heading,
            meta: date,
          }))}
        />
      </Section>
    </>
  );
}
