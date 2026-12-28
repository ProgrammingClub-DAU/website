const COLORS = ["#ffc637", "#ffd978", "#7299ff", "#2fcfd2", "#4fcb74", "#cf83ea", "#ff7272"];
const LIFE_MS = 1100;

/**
 * Pixels thrown from a point, for something worth marking: an event joined, a
 * post published, somebody checked in. Call it with the element that was pressed.
 * Makes its own canvas and removes it when the last pixel is gone.
 */
export function pixelBurst(from: Element | null, count = 46) {
  if (!from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = from.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:95";
  document.body.append(canvas);
  ctx.scale(ratio, ratio);

  const pixels = Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
    const speed = 180 + Math.random() * 380;
    return {
      x: box.left + box.width * Math.random(),
      y: box.top + box.height / 2,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 4 + Math.floor(Math.random() * 3) * 2,
      color: COLORS[i % COLORS.length],
    };
  });

  const start = performance.now();
  const draw = (now: number) => {
    const t = Math.max(0, now - start) / 1000;
    if (t * 1000 > LIFE_MS) {
      canvas.remove();
      return;
    }
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.globalAlpha = Math.min(1, (LIFE_MS / 1000 - t) * 3);
    for (const p of pixels) {
      // On a two-pixel grid, so they step like pixels rather than glide.
      const x = Math.round((p.x + p.vx * t) / 2) * 2;
      const y = Math.round((p.y + p.vy * t + 620 * t * t) / 2) * 2;
      ctx.fillStyle = p.color;
      ctx.fillRect(x, y, p.size, p.size);
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
