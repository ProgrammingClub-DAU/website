"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Lock, X } from "lucide-react";

import { BannerGraphic } from "@/components/site/leaderboard/banner-graphic";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { RANK_BANNERS, RATING_BANNERS, isBannerUnlocked, type BannerConfig } from "@/lib/banner-config";
import { leaderboardService } from "@/lib/services/leaderboard";
import { cn } from "@/lib/utils";

/** Only what choosing a banner needs to know about the member. */
export interface BannerOwner {
  equippedBannerId: string;
  /** Best rating so far. A banner stays unlocked after the rating drops. */
  maxRating: number;
  isPlatformCreator: boolean;
}

/** Lets a member pick the banner behind their name. Their own only. */
export function BannerPicker({
  owner,
  open,
  onClose,
  onEquipped,
}: {
  owner: BannerOwner;
  open: boolean;
  onClose: () => void;
  onEquipped: (bannerId: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const equip = async (banner: BannerConfig) => {
    setSaving(banner.id);
    try {
      await leaderboardService.equipBanner(banner.id);
      toast.success(`${banner.name} banner is on.`);
      onEquipped(banner.id);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not change your banner. Try again."));
    } finally {
      setSaving(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      aria-labelledby="banner-picker-title"
      className="m-auto max-h-[88dvh] w-[min(94vw,680px)] rounded-panel border border-border bg-surface p-0 text-foreground shadow-float backdrop:bg-black/60"
    >
      {open && (
        <div>
          <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-hairline bg-surface px-5 py-4 sm:px-6">
            <div>
              <h2 id="banner-picker-title" className="text-lead font-bold">
                Choose your banner
              </h2>
              <p className="text-sm text-fg-muted">
                Your best rating is {owner.maxRating || "not set yet"}. A higher one unlocks more.
              </p>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
              <X aria-hidden />
            </Button>
          </header>

          <ul className="grid gap-3 p-5 sm:grid-cols-2 sm:px-6">
            {RATING_BANNERS.map((banner) => {
              const unlocked = isBannerUnlocked(banner, owner.maxRating, owner);
              const equipped = owner.equippedBannerId === banner.id;
              return (
                <li key={banner.id}>
                  <button
                    type="button"
                    disabled={!unlocked || saving !== null}
                    aria-pressed={equipped}
                    onClick={() => !equipped && equip(banner)}
                    className={cn(
                      "group block w-full overflow-hidden rounded-control border text-left transition-colors disabled:cursor-not-allowed",
                      equipped ? "border-primary ring-2 ring-primary" : "border-border enabled:hover:border-hairline-strong"
                    )}
                  >
                    <span className={cn("relative block h-16", !unlocked && "opacity-35 grayscale")}>
                      <BannerGraphic banner={banner} />
                    </span>
                    <span className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <span className="text-sm font-semibold">{banner.name}</span>
                      <span className="inline-flex items-center gap-1 text-meta text-fg-muted">
                        {saving === banner.id ? (
                          "Saving…"
                        ) : equipped ? (
                          <>
                            <Check className="size-3.5 text-primary" aria-hidden /> In use
                          </>
                        ) : unlocked ? (
                          "Use this"
                        ) : (
                          <>
                            <Lock className="size-3.5" aria-hidden />
                            {banner.id === "creator-vip" ? "Site builders only" : `Reach ${banner.minRating}`}
                          </>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-hairline px-5 py-4 sm:px-6">
            <p className="text-sm text-fg-muted">
              The top three on the leaderboard show a gold, silver or bronze banner while they hold their place.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-3" aria-hidden>
              {Object.values(RANK_BANNERS).map((banner) => (
                <span key={banner.id} className="relative h-8 overflow-hidden rounded-control">
                  <BannerGraphic banner={banner} />
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
