"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  /** What will happen, in plain words. */
  description: ReactNode;
  /** When set, the confirm button stays disabled until this is typed exactly. */
  confirmText?: string;
  confirmLabel?: string;
  /** Off for a confirmation that destroys nothing. */
  danger?: boolean;
  busy?: boolean;
  /** Shown inside the dialog, e.g. a refusal from the server. */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Asks before something that cannot be undone, saying what will be lost. For
 * deletes that take real records with them it can also require the item's name
 * to be typed, which cannot be clicked through by accident.
 *
 * Native <dialog>: focus is trapped and restored, Escape cancels, and the page
 * behind is inert, without any code here.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  confirmLabel = "Delete",
  danger = true,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const matches = !confirmText || typed.trim() === confirmText.trim();

  return (
    <dialog
      ref={dialogRef}
      onClose={() => {
        setTyped("");
        onCancel();
      }}
      // Escape while a request is in flight would close the dialog on something
      // that is still happening; hold it open until the answer arrives.
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      aria-labelledby="confirm-dialog-title"
      className="m-auto w-[min(92vw,460px)] rounded-panel border border-border bg-surface p-0 text-foreground shadow-float backdrop:bg-black/60"
    >
      {open && (
        <form
          method="dialog"
          onSubmit={(event) => {
            event.preventDefault();
            if (matches && !busy) onConfirm();
          }}
          className="space-y-5 p-6"
        >
          <div className="space-y-2">
            <h2 id="confirm-dialog-title" className="text-lead leading-snug font-bold">
              {title}
            </h2>
            <div className="text-sm leading-relaxed text-fg-muted">{description}</div>
          </div>

          {confirmText && (
            <Field label={`Type “${confirmText}” to confirm`} required>
              <Input autoComplete="off" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} />
            </Field>
          )}

          {error && (
            <p role="alert" className="rounded-control bg-bad/10 p-3 text-sm text-bad">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => dialogRef.current?.close()} disabled={busy}>
              Cancel
            </Button>
            <Button variant={danger ? "danger" : "default"} type="submit" disabled={!matches || busy}>
              {busy ? "Working…" : confirmLabel}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
