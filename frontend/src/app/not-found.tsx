import Link from "next/link";

import { DotDigits } from "@/components/effects/dot-digits";
import { PageHeader } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageHeader
      algorithm="bfs"
      className="min-h-[60vh] md:pt-24"
      title="Page not found"
      description="We searched every reachable page and this was not one of them. The link may be old, or what it pointed to may have been removed."
    >
      <DotDigits text="404" className="mb-8 w-56 text-medal" />
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">Go to the home page</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/events">See events</Link>
        </Button>
      </div>
    </PageHeader>
  );
}
