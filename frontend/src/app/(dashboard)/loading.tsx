/**
 * Shown at once while a page waits for the backend, which sleeps on its free
 * tier and can take several seconds to wake.
 */

import { Section } from "@/components/site/primitives";
import { Skeleton } from "@/components/ui/notice";

export default function Loading() {
  return (
    <Section className="pt-8 md:pt-12">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-11 w-full max-w-xs" />
      <Skeleton className="mt-4 h-5 w-full max-w-lg" />
      <div className="mt-10 space-y-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    </Section>
  );
}
