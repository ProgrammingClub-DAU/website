"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

import { pixelBurst } from "@/components/effects/pixel-burst";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { eventsService } from "@/lib/services/events";
import { useAuthStore } from "@/store/auth";
import type { RegistrationStatus } from "@/types/api";

/** RSVP for an event, or cancel it, with how many places are taken. */
export function RegistrationButton({ eventId }: { eventId: number }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [mounted, setMounted] = useState(false);
  const [status, setStatus] = useState<RegistrationStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    if (!isAuthenticated) return;
    let ignore = false;
    eventsService
      .getRegistrationStatus(eventId)
      .then((data) => !ignore && setStatus(data))
      .catch(() => !ignore && setFailed(true));
    return () => {
      ignore = true;
    };
  }, [eventId, isAuthenticated]);

  const register = async () => {
    setBusy(true);
    try {
      setStatus(await eventsService.registerForEvent(eventId));
      pixelBurst(row.current, 70);
      toast.success("You are on the list. See you there.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not RSVP. It may be full or closed."));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await eventsService.unregisterFromEvent(eventId);
      setStatus((prev) => prev && { ...prev, registered: false, count: Math.max(0, prev.count - 1) });
      toast.success("RSVP cancelled.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not cancel your RSVP. Try again."));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (!mounted) return <Skeleton className="h-10 w-40" />;
  if (!isAuthenticated) {
    return (
      <Button asChild>
        <Link href={`/login?next=/events/${eventId}`}>Sign in to RSVP</Link>
      </Button>
    );
  }
  if (failed) return <p className="text-sm text-fg-muted">Could not check your RSVP. Reload the page to try again.</p>;
  if (!status) return <Skeleton className="h-10 w-40" />;

  const isFull = status.capacity != null && status.count >= status.capacity;
  const taken = status.capacity != null ? `${status.count} of ${status.capacity} places taken` : `${status.count} going`;

  return (
    <div ref={row} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {status.registered ? (
        <>
          <span className="inline-flex items-center gap-2 text-body font-semibold text-ok">
            <Check className="size-5" aria-hidden /> You are going
          </span>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirming(true)}>
            Cancel RSVP
          </Button>
        </>
      ) : !status.open ? (
        <span className="text-body font-semibold">RSVPs are closed</span>
      ) : isFull ? (
        <span className="text-body font-semibold">This event is full</span>
      ) : (
        <Button onClick={register} disabled={busy}>
          {busy ? "Saving…" : "RSVP"}
        </Button>
      )}
      <span className="text-sm text-fg-muted tabular-nums">{taken}</span>

      <ConfirmDialog
        open={confirming}
        title="Cancel your RSVP?"
        description="Your place goes back to the list. You can RSVP again while places are left."
        confirmLabel="Cancel RSVP"
        busy={busy}
        onConfirm={cancel}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
