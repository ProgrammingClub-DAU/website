"use client";

import Image from "next/image";
import { useState } from "react";

import { PhotoLightbox, type LightboxPhoto } from "@/components/site/photo-lightbox";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Photos as a mosaic: the first one large, the rest around it. Each opens in the
 * viewer. Images are lazy and sized by the host, so a page of them stays light.
 */
export function PhotoGrid({
  photos,
  initial,
  className,
}: {
  photos: LightboxPhoto[];
  /** How many to show before "Show all". Everything, when not set. */
  initial?: number;
  className?: string;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  if (photos.length === 0) return null;

  const visible = initial && !expanded ? photos.slice(0, initial) : photos;
  // A large first tile needs enough others to fill the space beside it.
  const hasLead = visible.length >= 5;

  // Whichever number of columns leaves no gap at the end.
  const threeAcross = visible.length % 3 === 0;
  const isAlone = visible.length === 1;

  return (
    <>
      <ul className={cn("grid grid-cols-2 gap-1.5 sm:gap-2", threeAcross ? "md:grid-cols-3" : "md:grid-cols-4", className)}>
        {visible.map((photo, i) => {
          const isLead = hasLead && i === 0;
          return (
            <li key={photo.id} className={isLead ? "col-span-2 row-span-2" : isAlone ? "col-span-2" : undefined}>
              <button
                type="button"
                onClick={() => setOpenIndex(i)}
                aria-label={`Open photo ${i + 1} of ${photos.length}${photo.caption ? `: ${photo.caption}` : ""}`}
                className={cn(
                  "group relative block w-full overflow-hidden rounded-control bg-surface-2",
                  isLead ? "aspect-[4/3] md:aspect-auto md:h-full" : "aspect-[4/3]"
                )}
              >
                <Image
                  src={photo.imageUrl}
                  alt=""
                  fill
                  sizes={isLead || isAlone ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
                  className="object-cover transition-opacity duration-150 group-hover:opacity-85"
                />
              </button>
            </li>
          );
        })}
      </ul>

      {visible.length < photos.length && (
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setExpanded(true)}>
          Show all {photos.length} photos
        </Button>
      )}

      <PhotoLightbox photos={photos} index={openIndex} onIndexChange={setOpenIndex} onClose={() => setOpenIndex(null)} />
    </>
  );
}
