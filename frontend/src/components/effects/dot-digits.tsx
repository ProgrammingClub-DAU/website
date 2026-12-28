import { cn } from "@/lib/utils";

/** Digits on a 4×7 matrix, one number per row, most significant bit on the left. */
const GLYPHS: Record<string, number[]> = {
  "0": [6, 9, 9, 9, 9, 9, 6],
  "1": [2, 6, 2, 2, 2, 2, 7],
  "2": [6, 9, 1, 2, 4, 8, 15],
  "3": [14, 1, 1, 6, 1, 1, 14],
  "4": [9, 9, 9, 15, 1, 1, 1],
  "5": [15, 8, 8, 14, 1, 1, 14],
  "6": [6, 8, 8, 14, 9, 9, 6],
  "7": [15, 1, 1, 2, 4, 4, 4],
  "8": [6, 9, 9, 6, 9, 9, 6],
  "9": [6, 9, 9, 7, 1, 1, 6],
};

/**
 * A number on a dot-matrix display, like the clock at a contest. Dots that are off
 * stay faintly visible, and each fades as it changes.
 */
export function DotDigits({ text, className }: { text: string; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${text.length * 5 - 1} 7`}
      className={cn("dot-digits block h-auto fill-current", className)}
    >
      {[...text].map((digit, at) =>
        (GLYPHS[digit] ?? GLYPHS["0"]).map((bits, y) =>
          [0, 1, 2, 3].map((x) => (
            <rect
              key={`${at}-${y}-${x}`}
              x={at * 5 + x + 0.1}
              y={y + 0.1}
              width={0.8}
              height={0.8}
              rx={0.12}
              opacity={bits & (8 >> x) ? 1 : 0.09}
            />
          ))
        )
      )}
    </svg>
  );
}
