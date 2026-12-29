import { hashOf, nextLine, ruleOf } from "@/lib/automaton";
import { hueFor } from "@/lib/hues";
import { cn } from "@/lib/utils";

const COLS = 32;
const ROWS = 20;

/**
 * A picture for something that has none: a cellular automaton grown from its name.
 * The name picks the rule, the first row and the colour, so it is always the same
 * for the same thing. Plain SVG, drawn on the server where the page is.
 */
export function AutomatonArt({ seed, className }: { seed: string; className?: string }) {
  const hash = hashOf(seed);
  let line = new Uint8Array(COLS);
  // One to three live cells, far enough apart to grow before they meet.
  for (let i = 0; i <= hash % 3; i++) line[((hash >>> 4) + i * 11) % COLS] = 1;
  let path = "";
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) if (line[x]) path += `M${x} ${y}h.72v.72h-.72z`;
    line = nextLine(line, ruleOf(seed));
  }

  return (
    <svg
      aria-hidden
      viewBox={`-0.6 -0.6 ${COLS + 0.9} ${ROWS + 0.9}`}
      preserveAspectRatio="xMidYMin slice"
      data-hue={hueFor(seed)}
      className={cn("automaton-art block bg-ground text-primary", className)}
    >
      <path d={path} fill="currentColor" />
    </svg>
  );
}
