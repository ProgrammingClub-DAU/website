import type { BannerConfig } from "@/lib/banner-config";

/** Line art for each kind of banner, drawn in one colour. It sits beside a member's rating. */
const SHAPES: Record<BannerConfig["animation"], (c: string) => string> = {
  geometric: () => "",
  waves: (c) =>
    `<g fill="none" stroke="${c}"><path stroke-width="2.5" d="M0 105Q90 20 190 78T360 18"/><path stroke-width="1.5" d="M20 120Q110 45 200 95T360 40"/><path stroke-width="1" d="M60 120Q140 70 220 108T360 64"/></g>`,
  circuits: (c) =>
    `<g fill="none" stroke="${c}" stroke-width="2"><path d="M60 104H140L172 72H270"/><path d="M20 24H90L122 56H220"/><path d="M190 110L222 88H330"/><path d="M200 14H262L284 36H350"/></g><g fill="${c}"><circle cx="270" cy="72" r="5"/><circle cx="220" cy="56" r="4"/><circle cx="330" cy="88" r="4"/></g>`,
  particles: (c) =>
    `<g fill="${c}">${[[60, 80, 2], [110, 30, 3], [150, 92, 2], [190, 52, 4], [230, 20, 2], [250, 96, 3], [290, 60, 5], [320, 26, 3], [338, 90, 2]].map(([x, y, r]) => `<path d="M${x} ${y - r * 3}L${x + r} ${y - r}L${x + r * 3} ${y}L${x + r} ${y + r}L${x} ${y + r * 3}L${x - r} ${y + r}L${x - r * 3} ${y}L${x - r} ${y - r}Z"/>`).join("")}</g>`,
  flames: (c) =>
    `<g fill="${c}"><path opacity=".55" d="M90 120Q112 62 134 120Z"/><path opacity=".7" d="M130 120Q164 28 196 120Z"/><path d="M190 120Q228 8 262 120Z"/><path opacity=".7" d="M256 120Q286 44 314 120Z"/><path opacity=".55" d="M308 120Q334 66 360 120Z"/></g>`,
  sunburst: (c) =>
    `<g stroke="${c}" stroke-width="7">${Array.from({ length: 11 }, (_, i) => {
      const a = (i * Math.PI) / 11 + 0.14;
      return `<path d="M180 128L${(180 + Math.cos(a) * 300).toFixed(0)} ${(128 - Math.sin(a) * 300).toFixed(0)}"/>`;
    }).join("")}</g>`,
  shimmer: (c) =>
    `<g fill="${c}"><path opacity=".8" d="M150 120L210 0H238L178 120Z"/><path opacity=".5" d="M206 120L266 0H276L216 120Z"/><path opacity=".35" d="M80 120L140 0H146L86 120Z"/></g>`,
  sparks: (c) => `<g fill="${c}"><circle cx="280" cy="40" r="4"/><circle cx="320" cy="84" r="3"/></g>`,
};

const cache = new Map<string, string>();

/**
 * A banner as one CSS background image.
 *
 * The leaderboard shows a banner on many rows at once. As a shared image the
 * browser paints it once and reuses it, where an inline SVG per row was laid
 * out and filtered fifty times. That was most of what made the page heavy.
 */
export function bannerArt(banner: BannerConfig): string {
  let art = cache.get(banner.id);
  if (art === undefined) {
    const shapes = SHAPES[banner.animation](banner.colors.accent);
    art = shapes
      ? `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120" ><g opacity=".6">${shapes}</g></svg>`)}")`
      : "";
    cache.set(banner.id, art);
  }
  return art;
}
