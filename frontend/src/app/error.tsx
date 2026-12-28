/**
 * Route-level error boundary.
 *
 * Without this, a throw anywhere in a page replaces the entire document with
 * Next's bare 500 page: no navbar, no way back. This keeps the shell and offers
 * a retry.
 */

"use client";

import Link from "next/link";
import { useEffect } from "react";

import { PageHeader } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // So a member's report ("the leaderboard broke") is traceable to a stack.
    console.error("Route error:", error);
  }, [error]);

  return (
    <PageHeader
      className="min-h-[50vh] md:pt-24"
      title="This page did not load"
      description="The problem is on our side. The server sleeps when nobody is using it, so trying again in a few seconds often works."
    >
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
      {error.digest && (
        <p className="mt-6 text-meta text-fg-muted">
          If it keeps happening, tell the committee this code: <code className="font-mono">{error.digest}</code>
        </p>
      )}
    </PageHeader>
  );
}
