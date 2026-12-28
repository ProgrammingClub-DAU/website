import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { GalleryTabs } from "@/components/site/gallery-tabs";
import { PhotoGrid } from "@/components/site/photo-grid";
import { PageHeader, Section } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { getPublicBatchPhotos, getPublicBatchYears } from "@/lib/public-data";
import type { MemberGalleryPhoto } from "@/types/api";

// The year is a query parameter, so each batch has an address that can be shared.
export const metadata: Metadata = {
  title: "Batch photos",
  description: "Photos of each batch of the Programming Club @ DAU.",
};

export const dynamic = "force-dynamic";

export default async function BatchGalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const requested = Number((await searchParams).year);

  let years: number[] = [];
  let photos: MemberGalleryPhoto[] = [];
  let unreachable = false;
  let selected: number | null = null;

  try {
    // Newest batch first, whatever order the server returns.
    years = [...(await getPublicBatchYears())].sort((a, b) => b - a);

    // An unknown or missing year falls back to the newest batch rather than an
    // empty page -- a stale link should still land somewhere useful.
    selected = years.includes(requested) ? requested : (years[0] ?? null);

    if (selected !== null) {
      photos = await getPublicBatchPhotos(selected);
    }
  } catch (error) {
    console.error("Batch gallery: could not load photos:", error);
    unreachable = true;
  }

  return (
    <>
      <PageHeader algorithm="flood" title="Gallery" description="The club's members, by the year they joined.">
        <GalleryTabs active="batches" />
      </PageHeader>

      <Section>
        {unreachable ? (
          <Notice tone="error" title="Could not load batch photos">
            The server may be waking up. Reload in a few seconds.
          </Notice>
        ) : years.length === 0 ? (
          <Notice title="No batch photos yet">They appear here once the committee adds them.</Notice>
        ) : (
          <>
            <nav aria-label="Batch year" className="mb-6 flex flex-wrap gap-2">
              {years.map((year) => (
                <Button key={year} asChild size="sm" variant={year === selected ? "default" : "outline"}>
                  <Link href={`/gallery/batches?year=${year}`} aria-current={year === selected ? "page" : undefined}>
                    {year}
                  </Link>
                </Button>
              ))}
            </nav>

            {photos.length === 0 ? (
              <Notice title={`No photos of batch ${selected} yet`} />
            ) : photos.length < 3 ? (
              // One or two photos are shown whole; a grid of four would leave them tiny.
              <ul className={photos.length === 2 ? "grid gap-4 md:grid-cols-2" : undefined}>
                {photos.map((photo) => (
                  <li key={photo.id}>
                    <figure>
                      <Image
                        src={photo.imageUrl}
                        alt={photo.caption ?? `Batch ${photo.batchYear}`}
                        width={1240}
                        height={827}
                        sizes="(min-width: 1280px) 1240px, 100vw"
                        className="h-auto w-full rounded-panel bg-surface-2"
                      />
                      {photo.caption && <figcaption className="mt-2 text-sm text-fg-muted">{photo.caption}</figcaption>}
                    </figure>
                  </li>
                ))}
              </ul>
            ) : (
              <PhotoGrid
                photos={photos.map((photo) => ({
                  id: photo.id,
                  imageUrl: photo.imageUrl,
                  caption: photo.caption,
                  title: `Batch ${photo.batchYear}`,
                }))}
              />
            )}
          </>
        )}
      </Section>
    </>
  );
}
