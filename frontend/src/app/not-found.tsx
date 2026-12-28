import Link from "next/link";

import { PageHeader } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageHeader
      className="min-h-[50vh] md:pt-24"
      title="Page not found"
      description="The link may be old, or what it pointed to may have been removed."
    >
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
