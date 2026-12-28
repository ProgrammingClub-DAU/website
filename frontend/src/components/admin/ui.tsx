"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, MoreHorizontal, Search, X, type LucideIcon } from "lucide-react";
import { createPortal } from "react-dom";
import { Dialog, DropdownMenu } from "radix-ui";

import { PageHeader } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { adminSection, type AdminTab } from "@/lib/admin-sections";
import { apiErrorMessage } from "@/lib/api-error";
import { openUploadWidget } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

/** How every admin section opens, with its algorithm at work behind it. */
export function AdminHeader({ tab, actions, children }: { tab: AdminTab; actions?: ReactNode; children?: ReactNode }) {
  const section = adminSection(tab);
  return (
    <PageHeader
      algorithm={section.algorithm}
      title={section.label}
      description={section.description + "."}
      actions={actions}
      className="md:pt-10 md:pb-10"
    >
      {children}
    </PageHeader>
  );
}

/** Everything under a section's header. */
export function AdminBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rise container-page space-y-6 pb-16", className)}>{children}</div>;
}

export function Panel({ title, description, action, children, className }: { title?: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-panel border border-border bg-surface p-5 md:p-6", className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            {title && <h2 className="font-heading text-lg leading-snug font-medium">{title}</h2>}
            {description && <p className="mt-1 max-w-[64ch] text-sm text-fg-muted text-pretty">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function SearchInput({ value, onChange, label, className }: { value: string; onChange: (value: string) => void; label: string; className?: string }) {
  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
      <Input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} className="pl-9" />
    </div>
  );
}

/**
 * One page of a list, and the control to move through it. Give it whatever the
 * list is filtered by as `reset`, so a new filter starts from the first page.
 */
export function usePaging<T>(items: T[], size: number, reset: unknown) {
  const [state, setState] = useState({ page: 0, reset });
  const last = Math.max(0, Math.ceil(items.length / size) - 1);
  const page = Math.min(state.reset === reset ? state.page : 0, last);
  const go = (next: number) => setState({ page: next, reset });
  const pager = last > 0 && (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3">
      <p className="text-meta text-fg-muted tabular-nums">
        {page * size + 1} to {Math.min(items.length, (page + 1) * size)} of {items.length}
      </p>
      <div className="flex gap-1.5">
        <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={page === 0} onClick={() => go(page - 1)}>
          <ChevronLeft aria-hidden />
        </Button>
        <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={page === last} onClick={() => go(page + 1)}>
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
  return { shown: items.slice(page * size, (page + 1) * size), pager };
}

export interface RowAction {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

/** What else can be done to a row, behind one button. */
export function RowMenu({ label, actions }: { label: string; actions: (RowAction | false)[] }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="z-[60] min-w-48 rounded-panel border border-border bg-surface p-1.5 shadow-float">
          {actions.map(
            (action) =>
              action && (
                <DropdownMenu.Item
                  key={action.label}
                  disabled={action.disabled}
                  onSelect={action.onSelect}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm outline-none data-disabled:cursor-not-allowed data-disabled:opacity-45 data-highlighted:bg-surface-2",
                    action.danger ? "text-bad" : "text-foreground"
                  )}
                >
                  <action.icon className={cn("size-4", !action.danger && "text-fg-muted")} aria-hidden />
                  {action.label}
                </DropdownMenu.Item>
              )
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

interface Question {
  title: string;
  description: ReactNode;
  confirmText?: string;
  confirmLabel: string;
  danger?: boolean;
  /** Said when the server refuses without saying why. */
  failure: string;
  run: () => Promise<void>;
}

/**
 * Asks before doing something. The dialog stays open while it runs, and shows
 * the server's reason if it is refused.
 */
export function useConfirm() {
  const [question, setQuestion] = useState<Question | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialog = (
    <ConfirmDialog
      open={question !== null}
      title={question?.title ?? ""}
      description={question?.description}
      confirmText={question?.confirmText}
      confirmLabel={question?.confirmLabel}
      danger={question?.danger ?? true}
      busy={busy}
      error={error}
      onConfirm={async () => {
        if (!question) return;
        setBusy(true);
        setError(null);
        try {
          await question.run();
          setQuestion(null);
        } catch (err) {
          setError(apiErrorMessage(err, question.failure));
        } finally {
          setBusy(false);
        }
      }}
      onCancel={() => setQuestion(null)}
    />
  );
  const ask = (next: Question) => {
    setError(null);
    setQuestion(next);
  };
  return [ask, dialog] as const;
}

/**
 * A form in a drawer, beside the list it belongs to.
 *
 * Not modal, on purpose: Cloudinary's uploader opens on the page body, and a
 * modal dialog would leave it unclickable. The page behind is made inert here
 * instead. Closing with changes in the form asks first.
 */
export function FormSheet({
  open,
  title,
  description,
  dirty = false,
  busy = false,
  error,
  submitLabel,
  submitDisabled = false,
  wide = false,
  onClose,
  onSubmit,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  /** Something would be lost by closing. */
  dirty?: boolean;
  busy?: boolean;
  error?: string | null;
  submitLabel: string;
  submitDisabled?: boolean;
  wide?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const formId = useId();
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!open) return;
    const behind = document.getElementById("admin-frame");
    if (behind) behind.inert = true;
    document.documentElement.style.overflow = "hidden";
    return () => {
      if (behind) behind.inert = false;
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const close = () => {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  };

  return (
    <>
      <Dialog.Root open={open} modal={false} onOpenChange={(next) => !next && close()}>
        <Dialog.Portal>
          <div aria-hidden onClick={close} className="fixed inset-0 z-50 animate-in bg-black/60 duration-150 fade-in" />
          <Dialog.Content
            {...(!description && { "aria-describedby": undefined })}
            // Clicks in the uploader, a toast or the confirmation are not a wish to leave.
            onInteractOutside={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => {
              if (!asking) return;
              // Held back from the browser too, so the question is closed here.
              event.preventDefault();
              setAsking(false);
            }}
            className={cn(
              "fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-surface text-sm shadow-float duration-200 outline-none data-open:animate-in data-open:slide-in-from-right-16 data-open:fade-in",
              wide ? "sm:max-w-2xl" : "sm:max-w-lg"
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-6">
              <div>
                <Dialog.Title className="font-heading text-xl leading-snug font-medium">{title}</Dialog.Title>
                {description && <Dialog.Description className="mt-1 text-sm text-fg-muted">{description}</Dialog.Description>}
              </div>
              <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={close} className="-mr-2">
                <X aria-hidden />
              </Button>
            </div>
            <form
              id={formId}
              onSubmit={(event) => {
                event.preventDefault();
                if (!busy) onSubmit();
              }}
              className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6"
            >
              {children}
            </form>
            <div className="space-y-3 border-t border-hairline px-5 py-4 sm:px-6">
              {error && (
                <p role="alert" className="rounded-control bg-bad/10 p-3 text-sm text-bad">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={close} disabled={busy}>
                  Cancel
                </Button>
                <Button type="submit" form={formId} disabled={busy || submitDisabled}>
                  {busy ? "Saving…" : submitLabel}
                </Button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {/* On the body, since everything in the admin frame is inert by now. */}
      {open &&
        createPortal(
          <ConfirmDialog
            open={asking}
            title="Leave without saving?"
            description="What you typed here will be lost."
            confirmLabel="Leave"
            onConfirm={() => {
              setAsking(false);
              onClose();
            }}
            onCancel={() => setAsking(false)}
          />,
          document.body
        )}
    </>
  );
}

/** Opens the uploader, or says what to do when it is not there. */
export function uploadImages(options: Parameters<typeof openUploadWidget>[0]) {
  if (!openUploadWidget(options)) {
    toast.error("The photo uploader did not load. Reload the page, or paste a link to the image.");
  }
}

/** An image by link, or uploaded: the uploader fills in the link. */
export function ImageInput({ value, onChange, folder, ...props }: { value: string; onChange: (url: string) => void; folder: string } & Pick<React.ComponentProps<"input">, "id" | "required" | "aria-describedby" | "aria-invalid">) {
  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <Input {...props} type="url" placeholder="https://" value={value} onChange={(e) => onChange(e.target.value)} />
        <Button type="button" variant="outline" onClick={() => uploadImages({ folder, onUpload: onChange })}>
          <ImagePlus aria-hidden /> Upload
        </Button>
      </div>
      {/^https?:\/\/\S+$/.test(value) && (
        // Any host at all, which next/image would refuse.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="h-32 w-full rounded-control border border-border bg-surface-2 object-cover" />
      )}
    </div>
  );
}

/** A labelled switch, for settings that are on or off. */
export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-2.5">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-meta text-fg-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className="mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full bg-surface-3 p-0.5 transition-colors peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-checked:[&>span]:translate-x-5 peer-checked:[&>span]:bg-on-solid"
      >
        <span className="size-5 rounded-full bg-fg-muted transition-transform" />
      </span>
    </label>
  );
}
