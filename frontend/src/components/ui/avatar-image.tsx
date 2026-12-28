"use client";

import Image from "next/image";
import { useCallback, useState } from "react";

/** Covers the initials behind it, and gets out of the way if the photo cannot be loaded. */
export function AvatarImage({ src, size }: { src: string; size: number }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // It can fail before React is listening, so the image is also asked once on mount.
  const check = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth === 0) setFailedSrc(src);
    },
    [src]
  );
  if (failedSrc === src) return null;
  return (
    <Image
      ref={check}
      src={src}
      alt=""
      width={size}
      height={size}
      onError={() => setFailedSrc(src)}
      className="absolute inset-0 size-full object-cover"
    />
  );
}
