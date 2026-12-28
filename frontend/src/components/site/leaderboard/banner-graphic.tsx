import type { BannerConfig } from "@/lib/banner-config";
import { cn } from "@/lib/utils";

/**
 * A banner's artwork: its colours in angled bands. Plain CSS gradients, so a
 * page can show many of them. Fills its nearest positioned ancestor.
 */
export function BannerGraphic({ banner, className }: { banner: BannerConfig; className?: string }) {
  const { accent, gradient } = banner.colors;
  const tint = (percent: number) => `color-mix(in srgb, ${accent} ${percent}%, transparent)`;
  return (
    <div
      aria-hidden
      className={cn("absolute inset-0", className)}
      style={{
        backgroundImage: [
          `linear-gradient(115deg, transparent 52%, ${tint(20)} 52% 61%, transparent 61%)`,
          `linear-gradient(115deg, transparent 66%, ${tint(42)} 66% 72%, transparent 72%)`,
          `linear-gradient(115deg, transparent 77%, ${tint(80)} 77%)`,
          gradient,
        ].join(","),
      }}
    />
  );
}
