"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ExternalLink, ImagePlus, PencilLine, Plus, Trash2, Trophy, X, type LucideIcon } from "lucide-react";

import { AdminBody, AdminHeader, FormSheet, RowMenu, uploadImages, useConfirm } from "@/components/admin/ui";
import { SpotlightList } from "@/components/effects/spotlight";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { useArrival } from "@/hooks/use-arrival";
import { apiErrorMessage } from "@/lib/api-error";
import { todayIst } from "@/lib/cp-group";
import { hallOfFameService, type HallOfFameEntryRequest } from "@/lib/services/hall-of-fame";
import { formatDay } from "@/lib/utils";
import type { HallOfFameEntry } from "@/types/api";

interface LinkDraft {
  key: number;
  label: string;
  url: string;
}

interface PhotoDraft {
  key: number;
  imageUrl: string;
  caption: string;
}

interface Draft {
  heading: string;
  subheading: string;
  details: string;
  achievedOn: string;
  links: LinkDraft[];
  photos: PhotoDraft[];
}

const LIMITS = { links: 10, photos: 30 };

/** Matches the server's rule. */
const WEB_URL = /^https?:\/\/\S+$/;

let lastKey = 0;
const newKey = () => ++lastKey;

const draftFrom = (entry: HallOfFameEntry | null): Draft => ({
  heading: entry?.heading ?? "",
  subheading: entry?.subheading ?? "",
  details: entry?.details ?? "",
  achievedOn: entry?.achievedOn ?? todayIst(),
  links: entry?.links.map((l) => ({ key: newKey(), label: l.label, url: l.url })) ?? [],
  photos: entry?.photos.map((p) => ({ key: newKey(), imageUrl: p.imageUrl, caption: p.caption ?? "" })) ?? [],
});

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function HallOfFameManager() {
  const router = useRouter();
  const [entries, setEntries] = useState<HallOfFameEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<HallOfFameEntry | "new" | null>(null);
  const [version, setVersion] = useState(0);
  const [confirm, confirmDialog] = useConfirm();
  useArrival("new", () => setEditing("new"));

  useEffect(() => {
    let ignore = false;
    hallOfFameService
      .list()
      .then((list) => !ignore && setEntries(list))
      .catch((err) => !ignore && setError(apiErrorMessage(err, "Reload the page to try again.")));
    return () => {
      ignore = true;
    };
  }, [version]);

  const remove = (entry: HallOfFameEntry) =>
    confirm({
      title: `Delete ${entry.heading}?`,
      description:
        entry.photos.length > 0
          ? `Its ${count(entry.photos.length, "photo")} leave the gallery too. This cannot be undone.`
          : "This cannot be undone.",
      confirmText: entry.photos.length > 0 ? entry.heading : undefined,
      confirmLabel: "Delete entry",
      failure: "Could not delete the entry.",
      run: async () => {
        await hallOfFameService.remove(entry.id);
        setEntries((list) => list?.filter((e) => e.id !== entry.id) ?? null);
        toast.success(`${entry.heading} was deleted.`);
      },
    });

  const addButton = (
    <Button onClick={() => setEditing("new")}>
      <Plus aria-hidden /> Add an achievement
    </Button>
  );

  return (
    <>
      <AdminHeader tab="hallOfFame" actions={addButton} />
      <AdminBody>
        {error ? (
          <Notice tone="error" title="The Hall of Fame could not be loaded">
            {error}
          </Notice>
        ) : !entries ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <Notice title="Nothing here yet" action={addButton}>
            An ICPC rank, a contest won, a first Candidate Master.
          </Notice>
        ) : (
          <SpotlightList className="divide-y divide-hairline rounded-panel border border-border bg-surface/92">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-center gap-4 p-3 transition-colors hover:bg-surface-2/50 sm:p-4">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-control bg-surface-3">
                  {entry.photos[0] ? (
                    <Image src={entry.photos[0].imageUrl} alt="" fill sizes="64px" className="object-cover" />
                  ) : (
                    <Trophy className="absolute inset-0 m-auto size-6 text-medal" aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/hall-of-fame/${entry.id}`} className="font-heading text-lead leading-snug font-medium underline-offset-4 hover:underline">
                    {entry.heading}
                  </Link>
                  {entry.subheading && <p className="truncate text-sm text-fg-muted">{entry.subheading}</p>}
                  <p className="mt-0.5 text-meta text-fg-muted">
                    {formatDay(entry.achievedOn)}, {count(entry.photos.length, "photo")}, {count(entry.links.length, "link")}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setEditing(entry)} className="max-sm:hidden">
                  <PencilLine aria-hidden /> Edit
                </Button>
                <RowMenu
                  label={`More for ${entry.heading}`}
                  actions={[
                    { label: "Edit", icon: PencilLine, onSelect: () => setEditing(entry) },
                    { label: "View on the site", icon: ExternalLink, onSelect: () => router.push(`/hall-of-fame/${entry.id}`) },
                    { label: "Delete", icon: Trash2, danger: true, onSelect: () => remove(entry) },
                  ]}
                />
              </li>
            ))}
          </SpotlightList>
        )}
      </AdminBody>
      {editing && (
        <EntrySheet
          key={editing === "new" ? "new" : editing.id}
          entry={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            toast.success(message);
            setVersion((v) => v + 1);
          }}
        />
      )}
      {confirmDialog}
    </>
  );
}

function StepButton({ icon: Icon, label, onClick, disabled }: { icon: LucideIcon; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Button type="button" variant="ghost" size="icon-xs" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <Icon aria-hidden />
    </Button>
  );
}

/**
 * Edits an entry whole, links and photos included, and saves it in one request,
 * which is how the API replaces it. Nothing is written until then.
 */
function EntrySheet({ entry, onClose, onSaved }: { entry: HallOfFameEntry | null; onClose: () => void; onSaved: (message: string) => void }) {
  const [initial] = useState(() => draftFrom(entry));
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const setLink = (key: number, change: Partial<LinkDraft>) =>
    setDraft((d) => ({ ...d, links: d.links.map((l) => (l.key === key ? { ...l, ...change } : l)) }));

  const addPhoto = (imageUrl: string) =>
    setDraft((d) => (d.photos.length >= LIMITS.photos ? d : { ...d, photos: [...d.photos, { key: newKey(), imageUrl, caption: "" }] }));

  const save = async () => {
    const bad = draft.links.find((l) => !l.label.trim() || !WEB_URL.test(l.url.trim()));
    if (bad) {
      setError(bad.label.trim() ? `The link “${bad.label.trim()}” needs an address starting with https://` : "Every link needs a name.");
      return;
    }
    const payload: HallOfFameEntryRequest = {
      heading: draft.heading.trim(),
      subheading: draft.subheading.trim() || null,
      details: draft.details.trim() || null,
      achievedOn: draft.achievedOn,
      links: draft.links.map((l) => ({ label: l.label.trim(), url: l.url.trim() })),
      photos: draft.photos.map((p) => ({ imageUrl: p.imageUrl, caption: p.caption.trim() || null })),
    };
    setBusy(true);
    setError(null);
    try {
      if (entry) await hallOfFameService.update(entry.id, payload);
      else await hallOfFameService.create(payload);
      onSaved(entry ? "Changes saved." : `${payload.heading} is in the Hall of Fame.`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save the entry."));
      setBusy(false);
    }
  };

  return (
    <FormSheet
      open
      wide
      title={entry ? "Edit achievement" : "Add an achievement"}
      dirty={JSON.stringify(draft) !== JSON.stringify(initial)}
      busy={busy}
      error={error}
      submitLabel={entry ? "Save changes" : "Add to Hall of Fame"}
      onClose={onClose}
      onSubmit={save}
    >
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <Field label="Heading" required>
          <Input required maxLength={200} placeholder="Rank 42 at ICPC Amritapuri" value={draft.heading} onChange={(e) => set({ heading: e.target.value })} />
        </Field>
        <Field label="Date" required>
          <Input required type="date" value={draft.achievedOn} onChange={(e) => set({ achievedOn: e.target.value })} />
        </Field>
      </div>
      <Field label="Who" hint="The team and its members.">
        <Input maxLength={300} placeholder="Team Segfault: Asha, Vikram and Neel" value={draft.subheading} onChange={(e) => set({ subheading: e.target.value })} />
      </Field>
      <Field label="Details">
        <Textarea rows={4} maxLength={5000} placeholder="What happened, and why it matters to the club" value={draft.details} onChange={(e) => set({ details: e.target.value })} />
      </Field>

      <fieldset className="space-y-3 border-t border-hairline pt-5">
        <div className="flex items-center justify-between gap-3">
          <legend className="float-left text-sm font-semibold">Links</legend>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={draft.links.length >= LIMITS.links}
            onClick={() => set({ links: [...draft.links, { key: newKey(), label: "", url: "" }] })}
          >
            <Plus aria-hidden /> Add a link
          </Button>
        </div>
        {draft.links.length === 0 && <p className="text-meta text-fg-muted">A ranklist, an editorial, a news post.</p>}
        {draft.links.map((link, i) => (
          <div key={link.key} className="flex flex-wrap items-center gap-2">
            <Input aria-label={`Link ${i + 1}, name`} placeholder="Ranklist" maxLength={100} value={link.label} onChange={(e) => setLink(link.key, { label: e.target.value })} className="flex-1 basis-32 sm:flex-none" />
            <Input aria-label={`Link ${i + 1}, address`} type="url" placeholder="https://" maxLength={512} value={link.url} onChange={(e) => setLink(link.key, { url: e.target.value })} className="flex-1 basis-48" />
            <div className="flex">
              <StepButton icon={ArrowUp} label="Move up" disabled={i === 0} onClick={() => set({ links: move(draft.links, i, i - 1) })} />
              <StepButton icon={ArrowDown} label="Move down" disabled={i === draft.links.length - 1} onClick={() => set({ links: move(draft.links, i, i + 1) })} />
              <StepButton icon={X} label="Remove link" onClick={() => set({ links: draft.links.filter((l) => l.key !== link.key) })} />
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset className="space-y-3 border-t border-hairline pt-5">
        <div className="flex items-center justify-between gap-3">
          <legend className="float-left text-sm font-semibold">
            Photos {draft.photos.length > 0 && <span className="font-normal text-fg-muted">{draft.photos.length} of {LIMITS.photos}</span>}
          </legend>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={draft.photos.length >= LIMITS.photos}
            onClick={() => uploadImages({ folder: "cpclub/hall-of-fame", multiple: true, maxFiles: LIMITS.photos - draft.photos.length, onUpload: addPhoto })}
          >
            <ImagePlus aria-hidden /> Upload
          </Button>
        </div>
        <PhotoLink onAdd={addPhoto} />
        {draft.photos.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {draft.photos.map((photo, i) => (
              <li key={photo.key} className="overflow-hidden rounded-control border border-border bg-surface-2">
                <div className="relative aspect-video bg-surface-3">
                  <Image src={photo.imageUrl} alt="" fill sizes="300px" className="object-cover" />
                  {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-action px-2 py-0.5 text-xs font-bold text-on-action">Cover</span>}
                </div>
                <div className="flex items-center gap-1 p-1.5">
                  <Input
                    aria-label={`Photo ${i + 1}, caption`}
                    placeholder="Caption"
                    maxLength={300}
                    value={photo.caption}
                    onChange={(e) => set({ photos: draft.photos.map((p) => (p.key === photo.key ? { ...p, caption: e.target.value } : p)) })}
                    className="h-8 text-meta"
                  />
                  <StepButton icon={ArrowLeft} label="Move earlier" disabled={i === 0} onClick={() => set({ photos: move(draft.photos, i, i - 1) })} />
                  <StepButton icon={ArrowRight} label="Move later" disabled={i === draft.photos.length - 1} onClick={() => set({ photos: move(draft.photos, i, i + 1) })} />
                  <StepButton icon={Trash2} label="Remove photo" onClick={() => set({ photos: draft.photos.filter((p) => p.key !== photo.key) })} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-meta text-fg-muted">The first photo is the cover. Photos here also appear in the gallery.</p>
      </fieldset>
    </FormSheet>
  );
}

/** Adds a photo that is already online. */
function PhotoLink({ onAdd }: { onAdd: (url: string) => void }) {
  const [url, setUrl] = useState("");
  const add = () => {
    if (!WEB_URL.test(url.trim())) return;
    onAdd(url.trim());
    setUrl("");
  };
  return (
    <div className="flex gap-2">
      <Input
        aria-label="Link to a photo"
        type="url"
        placeholder="Or paste a link to an image"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          add();
        }}
        className="h-9"
      />
      <Button type="button" variant="outline" size="sm" disabled={!WEB_URL.test(url.trim())} onClick={add}>
        Add
      </Button>
    </div>
  );
}
