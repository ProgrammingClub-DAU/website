import type { ClubContestKind } from "@/types/api";

const KINDS: Record<ClubContestKind, string> = {
  GYM: "Gym contest",
  MASHUP: "Mashup",
  GROUP: "Group contest",
  OFFICIAL: "Codeforces round",
};

export function contestKindLabel(kind: ClubContestKind): string {
  return KINDS[kind] ?? kind;
}

/** 9000 -> "2h 30m". */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return [hours > 0 && `${hours}h`, minutes > 0 && `${minutes}m`].filter(Boolean).join(" ") || "0m";
}
