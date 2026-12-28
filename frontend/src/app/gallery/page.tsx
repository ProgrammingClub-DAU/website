import type { Metadata } from "next";
import Link from "next/link";

import { GalleryTabs } from "@/components/site/gallery-tabs";
import { PhotoGrid } from "@/components/site/photo-grid";
import { PageHeader, Section } from "@/components/site/primitives";
import { Notice } from "@/components/ui/notice";
import { getPublicGalleryPhotos } from "@/lib/public-data";
import { formatDay } from "@/lib/utils";
import type { GalleryPhoto } from "@/types/api";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photos from Programming Club @ DAU events and achievements at Dhirubhai Ambani University.",
};

// Photos added to an event this morning have to appear without a redeploy.
export const dynamic = "force-dynamic";

/** How many of an event's photos show before "Show all". Fills whole rows beside the large one. */
const PER_ALBUM = 9;

interface Album {
  key: string;
  href: string;
  title: string;
  date: string | null;
  location: string | null;
  photos: GalleryPhoto[];
}

/** One album per event or achievement, newest first. */
function toAlbums(photos: GalleryPhoto[]): Album[] {
  const albums = new Map<string, Album>();
  for (const photo of photos) {
    const key = `${photo.source}-${photo.sourceId}`;
    const album = albums.get(key) ?? {
      key,
      href: photo.source === "EVENT" ? `/events/${photo.sourceId}` : `/hall-of-fame/${photo.sourceId}`,
      title: photo.sourceTitle,
      date: photo.date,
      location: photo.location,
      photos: [],
    };
    album.photos.push(photo);
    albums.set(key, album);
  }
  return [...albums.values()].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export default async function GalleryPage() {
  let albums: Album[] | null = null;
  try {
    albums = toAlbums(await getPublicGalleryPhotos());
  } catch (error) {
    console.error("Gallery page: could not load photos:", error);
  }

  return (
    <>
      <PageHeader algorithm="flood" title="Gallery" description="Photos from club events and results.">
        <GalleryTabs active="events" />
      </PageHeader>

      <Section>
        {albums === null ? (
          <Notice tone="error" title="Could not load the gallery">
            The server may be waking up. Reload in a few seconds.
          </Notice>
        ) : albums.length === 0 ? (
          <Notice title="No photos yet">They appear here as the committee adds them to events.</Notice>
        ) : (
          <div className="space-y-14">
            {albums.map((album) => (
              <section key={album.key} aria-labelledby={album.key}>
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h2 id={album.key} className="font-heading text-xl font-medium tracking-[-0.01em]">
                    <Link href={album.href} className="underline-offset-4 hover:underline">
                      {album.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-fg-muted">
                    {[album.date && formatDay(album.date), album.location].filter(Boolean).join(", ")}
                  </p>
                </div>
                <PhotoGrid
                  initial={PER_ALBUM}
                  photos={album.photos.map((photo) => ({
                    id: photo.id,
                    imageUrl: photo.imageUrl,
                    caption: photo.caption,
                    title: album.title,
                    meta: [album.date && formatDay(album.date), album.location].filter(Boolean).join(", "),
                    href: album.href,
                    hrefLabel: photo.source === "EVENT" ? "See the event" : "See the result",
                  }))}
                />
              </section>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
