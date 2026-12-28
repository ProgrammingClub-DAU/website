"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Crown } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { ListLink } from "@/components/ui/list-link";
import { bannerArt } from "@/lib/banner-art";
import { RANK_BANNERS } from "@/lib/banner-config";
import { cn } from "@/lib/utils";

export interface PodiumPlace {
  id: number;
  name: string;
  avatarUrl: string | null;
  handle: string | null;
  value: string;
  detail: string | null;
}

const PLACES = [
  { banner: RANK_BANNERS["rank-gold"], order: "order-2", step: "h-20 sm:h-28", delay: 260 },
  { banner: RANK_BANNERS["rank-silver"], order: "order-1", step: "h-12 sm:h-18", delay: 130 },
  { banner: RANK_BANNERS["rank-bronze"], order: "order-3", step: "h-8 sm:h-12", delay: 0 },
] as const;

const CELEBRATED = "leaderboard-celebrated";

/**
 * The top three on their steps. They rise third, second, first, the way a
 * podium is announced, and first place gets confetti once per visit.
 */
export function Podium({ places, unit }: { places: PodiumPlace[]; unit: string }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem(CELEBRATED)) return;
      sessionStorage.setItem(CELEBRATED, "1");
    } catch {
      return;
    }
    const timer = window.setTimeout(async () => {
      const { default: confetti } = await import("canvas-confetti");
      const box = list.current?.getBoundingClientRect();
      if (!box || box.top > window.innerHeight) return;
      confetti({
        particleCount: 60,
        spread: 75,
        startVelocity: 32,
        origin: { x: (box.left + box.width / 2) / window.innerWidth, y: (box.top + 60) / window.innerHeight },
        colors: PLACES.map((p) => p.banner.colors.accent),
        disableForReducedMotion: true,
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <ol ref={list} aria-label="Top three" className="mx-auto flex max-w-3xl items-end gap-2 pt-9 sm:gap-4">
      {places.map((place, i) => (
        <Place key={place.id} place={place} index={i} unit={unit} />
      ))}
    </ol>
  );
}

function Place({ place, index, unit }: { place: PodiumPlace; index: number; unit: string }) {
  const { banner, order, step, delay } = PLACES[index];
  const card = useRef<HTMLDivElement>(null);
  const first = index === 0;

  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || !card.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    card.current.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
  };

  return (
    <li
      className={cn("podium-rise min-w-0 flex-1", order)}
      style={{ "--delay": `${delay}ms`, "--accent": banner.colors.accent } as CSSProperties}
    >
      <div
        className="[perspective:700px]"
        onPointerMove={tilt}
        onPointerLeave={() => card.current && (card.current.style.transform = "")}
      >
        <div
          ref={card}
          className="dark relative rounded-panel border bg-cover bg-center text-foreground transition-transform duration-200 ease-out"
          style={{ borderColor: banner.colors.accent, background: banner.colors.gradient }}
        >
          <span
            aria-hidden
            className="absolute inset-0 rounded-panel bg-cover bg-center opacity-20"
            style={{ backgroundImage: bannerArt(banner) }}
          />
          {first && <span aria-hidden className="podium-shine absolute inset-0 overflow-hidden rounded-panel" />}
          {first && (
            <Crown
              aria-hidden
              className="podium-crown absolute -top-8 left-1/2 size-7 -translate-x-1/2 fill-current sm:size-8"
              style={{ color: banner.colors.accent }}
            />
          )}
          <div className="relative flex flex-col items-center px-2 py-4 text-center sm:px-4 sm:py-5">
            <span className="rounded-full p-0.5" style={{ background: banner.colors.accent }}>
              <Avatar src={place.avatarUrl} name={place.name} size={first ? 64 : 52} />
            </span>
            <ListLink
              href={`/profile/${place.id}`}
              className="mt-2.5 line-clamp-2 max-w-full text-meta leading-snug font-semibold break-words text-white after:absolute after:inset-0 after:rounded-panel hover:underline hover:underline-offset-4 sm:line-clamp-1 sm:text-body"
            >
              {place.name}
            </ListLink>
            {place.handle && <p className="hidden max-w-full truncate text-meta text-white/75 sm:block">{place.handle}</p>}
            <p className="mt-2 font-heading text-xl leading-none font-bold tabular-nums sm:text-3xl" style={{ color: banner.colors.text }}>
              <CountUp value={place.value} delay={delay} />
            </p>
            <p className="mt-1 text-xs text-white/75">{place.detail ?? unit}</p>
          </div>
        </div>
      </div>
      <div
        aria-hidden
        className={cn("mt-2 flex items-center justify-center rounded-t-control border-t-3 font-heading text-3xl font-bold sm:text-5xl", step)}
        style={{
          borderColor: banner.colors.accent,
          color: `color-mix(in srgb, ${banner.colors.accent} 70%, var(--foreground))`,
          background: `linear-gradient(color-mix(in srgb, ${banner.colors.accent} 26%, var(--surface)), var(--background))`,
        }}
      >
        {index + 1}
      </div>
    </li>
  );
}

/** Counts up to a whole number. Anything else, or reduced motion, is shown as it is. */
function CountUp({ value, delay }: { value: string; delay: number }) {
  const target = /^\d+$/.test(value) ? Number(value) : null;
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (target === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const from = performance.now() + delay + 200;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - from) / 900));
      setShown(Math.round(target * (0.6 + 0.4 * (1 - (1 - t) ** 3))));
      if (t < 1) frame = requestAnimationFrame(step);
      else setShown(null);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, delay]);

  return (
    <>
      <span aria-hidden>{shown ?? value}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}
