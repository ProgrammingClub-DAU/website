"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { Trash2, Upload } from "lucide-react";

import { AdminBody, AdminHeader, uploadImages, useConfirm } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { eventsService } from "@/lib/services/events";
import { galleryService } from "@/lib/services/gallery";
import { formatEventDate, formatServerTimestamp } from "@/lib/utils";
import type { Event } from "@/types/api";

interface Photo {
  id: number;
  imageUrl: string;
  caption: string | null;
  uploadedAt: string;
}

/** Where photos are kept: an event, or a batch. */
interface Album {
  /** Also the React key, so each album starts fresh. */
  id: string;
  name: string;
  folder: string;
  list: () => Promise<Photo[]>;
  add: (imageUrl: string, caption: string | null) => Promise<Photo>;
  remove: (id: number) => Promise<void>;
}

const eventAlbum = (event: Event): Album => ({
  id: `event-${event.id}`,
  name: event.title,
  folder: `cpclub/events/${event.id}`,
  list: () => eventsService.getEventPhotos(event.id),
  add: (imageUrl, caption) => eventsService.addEventPhoto(event.id, { imageUrl, caption }),
  remove: eventsService.deleteEventPhoto,
});

const batchAlbum = (batchYear: number): Album => ({
  id: `batch-${batchYear}`,
  name: `the batch of ${batchYear}`,
  folder: `cpclub/batch_${batchYear}`,
  list: () => galleryService.getPhotosByBatch(batchYear),
  add: (imageUrl, caption) => galleryService.addMemberPhoto({ batchYear, imageUrl, caption }),
  remove: galleryService.deleteMemberPhoto,
});

export function GalleriesTab() {
  const [view, setView] = useState<"events" | "batches">("events");
  return (
    <>
      <AdminHeader tab="galleries" />
      <AdminBody>
        <Segmented
          label="Which photos"
          value={view}
          onChange={setView}
          options={[
            { value: "events", label: "Events" },
            { value: "batches", label: "Batches" },
          ]}
        />
        {view === "events" ? <EventPhotos /> : <BatchPhotos />}
      </AdminBody>
    </>
  );
}

function EventPhotos() {
  const [events, setEvents] = useState<Event[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);

  useEffect(() => {
    let ignore = false;
    eventsService
      .getAllAdmin()
      .then((list) => !ignore && setEvents(list.sort((a, b) => b.eventDate.localeCompare(a.eventDate))))
      .catch((err) => !ignore && setError(apiErrorMessage(err, "Reload the page to try again.")));
    return () => {
      ignore = true;
    };
  }, []);

  // The latest event that has happened is the one with photos to add.
  const event = events?.find((e) => e.id === chosen) ?? events?.find((e) => e.status === "COMPLETED") ?? events?.[0];
  const album = useMemo(() => event && eventAlbum(event), [event]);

  if (error) {
    return (
      <Notice tone="error" title="The events could not be loaded">
        {error}
      </Notice>
    );
  }
  if (!events) return <Skeleton className="h-64" />;
  if (!event || !album) return <Notice title="No events yet">Plan an event first, then its photos go here.</Notice>;

  return (
    <>
      <Field label="Event" required className="max-w-xl">
        <Select value={event.id} onChange={(e) => setChosen(Number(e.target.value))}>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}, {formatEventDate(e.eventDate, { day: "numeric", month: "short", year: "numeric" })}
            </option>
          ))}
        </Select>
      </Field>
      <AlbumEditor key={album.id} album={album} />
    </>
  );
}

function BatchPhotos() {
  const thisYear = new Date().getFullYear();
  const [years, setYears] = useState<number[] | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);

  useEffect(() => {
    let ignore = false;
    galleryService
      .getAvailableBatchYears()
      .then((list) => !ignore && setYears([...list].sort((a, b) => b - a)))
      .catch(() => !ignore && setYears([]));
    return () => {
      ignore = true;
    };
  }, []);

  const year = chosen ?? years?.[0] ?? thisYear;
  const album = useMemo(() => batchAlbum(year), [year]);
  if (!years) return <Skeleton className="h-64" />;
  // A batch with no photos yet can be opened too, to add its first.
  const choices = [...new Set([...years, year, ...Array.from({ length: 6 }, (_, i) => thisYear + 4 - i)])].sort((a, b) => b - a);

  return (
    <>
      <Field label="Batch" hint="The year they joined, as shown on the gallery page." required className="max-w-xs">
        <Select value={year} onChange={(e) => setChosen(Number(e.target.value))}>
          {choices.map((y) => (
            <option key={y} value={y}>
              {y}
              {!years.includes(y) && ", no photos yet"}
            </option>
          ))}
        </Select>
      </Field>
      <AlbumEditor key={album.id} album={album} />
    </>
  );
}

function AlbumEditor({ album }: { album: Album }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(0);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    let ignore = false;
    album
      .list()
      .then((list) => !ignore && setPhotos(list))
      .catch((err) => !ignore && setError(apiErrorMessage(err, "Reload the page to try again.")));
    return () => {
      ignore = true;
    };
  }, [album]);

  /** Saves one photo and shows it. True when it worked. */
  const add = async (imageUrl: string) => {
    setSaving((n) => n + 1);
    try {
      const photo = await album.add(imageUrl, caption.trim() || null);
      setPhotos((list) => [photo, ...(list ?? [])]);
      return true;
    } catch {
      return false;
    } finally {
      setSaving((n) => n - 1);
    }
  };

  /**
   * Each file is saved as it finishes uploading rather than all at the end, so a
   * tab closed half way keeps what got through and one bad file loses only itself.
   */
  const upload = () => {
    const saves: Promise<boolean>[] = [];
    uploadImages({
      folder: album.folder,
      multiple: true,
      maxFiles: 20,
      onUpload: (url) => saves.push(add(url)),
      onClose: async () => {
        const results = await Promise.all(saves);
        const failed = results.filter((ok) => !ok).length;
        const added = results.length - failed;
        if (added > 0) {
          toast.success(`${added} ${added === 1 ? "photo" : "photos"} added to ${album.name}.`);
          setCaption("");
        }
        if (failed > 0) toast.error(`${failed} ${failed === 1 ? "photo" : "photos"} could not be saved. Upload ${failed === 1 ? "it" : "those"} again.`);
      },
    });
  };

  const addLink = async () => {
    if (await add(link.trim())) {
      toast.success(`Photo added to ${album.name}.`);
      setLink("");
      setCaption("");
    } else {
      toast.error("Could not add the photo. Check that the link opens an image.");
    }
  };

  const remove = (photo: Photo) =>
    confirm({
      title: "Delete this photo?",
      description: `${photo.caption ? `“${photo.caption}” leaves` : "It leaves"} the gallery and cannot be brought back.`,
      confirmLabel: "Delete photo",
      failure: "Could not delete the photo.",
      run: async () => {
        await album.remove(photo.id);
        setPhotos((list) => list?.filter((p) => p.id !== photo.id) ?? null);
        toast.success("The photo was deleted.");
      },
    });

  return (
    <>
      <div className="grid gap-5 rounded-panel border border-dashed border-input bg-surface p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <Field label="Caption" hint="Goes on every photo you add next.">
          <Input maxLength={255} placeholder="Problem discussion after the round" value={caption} onChange={(e) => setCaption(e.target.value)} />
        </Field>
        <Button onClick={upload} className="md:mb-6.5">
          <Upload aria-hidden /> Upload photos
        </Button>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void addLink();
          }}
          className="flex flex-wrap items-center gap-2 border-t border-hairline pt-4 text-meta text-fg-muted md:col-span-2"
        >
          <label htmlFor="photo-link">Or use a link to an image</label>
          <Input id="photo-link" type="url" required placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} className="h-9 flex-1 basis-60" />
          <Button type="submit" variant="outline" size="sm" disabled={saving > 0}>
            Add
          </Button>
        </form>
      </div>

      {error ? (
        <Notice tone="error" title="The photos could not be loaded">
          {error}
        </Notice>
      ) : !photos ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/3]" />
          ))}
        </div>
      ) : photos.length === 0 && saving === 0 ? (
        <Notice title="No photos here yet">Up to 20 at a time, as JPG, PNG or WebP, 5 MB each.</Notice>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: saving }, (_, i) => (
            <li key={`saving-${i}`}>
              <Skeleton className="aspect-[4/3]" />
            </li>
          ))}
          {photos.map((photo) => (
            <li key={photo.id} className="group relative animate-in overflow-hidden rounded-panel border border-border bg-surface duration-300 fade-in zoom-in-95">
              <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
                <Image
                  src={photo.imageUrl}
                  alt={photo.caption ?? ""}
                  fill
                  sizes="(min-width: 1280px) 20vw, (min-width: 768px) 30vw, 50vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-meta font-medium">{photo.caption || <span className="text-fg-subtle">No caption</span>}</p>
                  <p className="text-xs text-fg-muted">{formatServerTimestamp(photo.uploadedAt, { day: "numeric", month: "short", year: "numeric" })}</p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${photo.caption || "this photo"}`} onClick={() => remove(photo)} className="hover:text-bad">
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {confirmDialog}
    </>
  );
}
