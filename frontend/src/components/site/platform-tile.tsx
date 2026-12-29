import Image from "next/image";

import { PLATFORM_ACCENT, PlatformMark, type PlatformId } from "@/components/site/platform-mark";
import { cn } from "@/lib/utils";

const MARKS: Record<string, PlatformId> = {
  CODEFORCES: "codeforces",
  LEETCODE: "leetcode",
  CODECHEF: "codechef",
  ATCODER: "atcoder",
};

/** Where a round is held, as its mark on its colour. A round of our own has the club's. */
export function PlatformTile({ platform, isClub = false, className }: { platform?: string | null; isClub?: boolean; className?: string }) {
  const mark = MARKS[platform?.toUpperCase() ?? ""];
  if (isClub) return <Image src="/logo-mark.png" alt="" width={36} height={36} className={cn("size-9 shrink-0 rounded-full", className)} />;
  const color = mark ? PLATFORM_ACCENT[mark] : "var(--fg-muted)";
  return (
    <span
      aria-hidden
      className={cn("grid size-9 shrink-0 place-items-center rounded-control", className)}
      style={{ color, background: `color-mix(in srgb, ${color} 20%, transparent)` }}
    >
      {mark && <PlatformMark platform={mark} className="size-4.5" />}
    </span>
  );
}
