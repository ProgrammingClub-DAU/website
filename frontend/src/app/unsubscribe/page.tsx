"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/notice";
import { apiErrorMessage } from "@/lib/api-error";
import { notificationsService } from "@/lib/services/notifications";

const KINDS: Record<string, string> = {
  EVENTS: "reminders the day before a club event",
  CONTESTS: "the day's contests",
};

type State = { status: "working" } | { status: "done"; kind: string } | { status: "failed"; reason: string };

function Unsubscribe() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<State>({ status: "working" });

  useEffect(() => {
    if (!token) {
      setState({ status: "failed", reason: "This link is incomplete. Open it from the email again." });
      return;
    }
    let ignore = false;
    notificationsService
      .unsubscribe(token)
      .then((data) => !ignore && setState({ status: "done", kind: data.kind }))
      .catch(
        (err) =>
          !ignore &&
          setState({ status: "failed", reason: apiErrorMessage(err, "This link has expired or has already been used.") })
      );
    return () => {
      ignore = true;
    };
  }, [token]);

  if (state.status === "working") {
    return (
      <div role="status">
        <span className="sr-only">Unsubscribing you</span>
        <Skeleton className="h-40" />
      </div>
    );
  }

  const done = state.status === "done";
  return (
    <div role="status">
      <h1 className="font-heading text-3xl leading-tight font-medium tracking-[-0.02em]">
        {done ? "You are unsubscribed" : "Could not unsubscribe you"}
      </h1>
      <p className="mt-3 text-body text-fg-muted text-pretty">
        {done
          ? `We will not email you ${KINDS[state.kind.toUpperCase()] ?? "these notifications"} any more. You can turn it back on in your profile.`
          : `${state.reason} You can also turn emails off in your profile.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild variant={done ? "outline" : "default"}>
          <Link href="/profile">Open your profile</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/">Home</Link>
        </Button>
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="mx-auto max-w-lg px-5 py-24">
      <Suspense fallback={<Skeleton className="h-40" />}>
        <Unsubscribe />
      </Suspense>
    </div>
  );
}
