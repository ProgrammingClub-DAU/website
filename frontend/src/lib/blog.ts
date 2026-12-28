import type { BlogStatus } from "@/types/api";
import type { Tone } from "@/components/ui/pill";

/** "dp, Graphs" -> ["dp", "graphs"]. The server keeps tags as one string. */
export function parseTags(tags: string | null | undefined): string[] {
  return (tags ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

/** The post without a first heading that only repeats its title. */
export function withoutTitle(content: string, title: string): string {
  const heading = content.match(/^\s*#{1,2}\s+(.+)\r?\n?/);
  const same = heading?.[1].toLowerCase().includes(title.trim().toLowerCase());
  return heading && same ? content.slice(heading[0].length) : content;
}

/** A post's text without its Markdown marks, for the excerpt and for search. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#+\s/gm, "")
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/[*_`>$]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const BLOG_STATUS: Record<BlogStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING_REVIEW: { label: "In review", tone: "warn" },
  PUBLISHED: { label: "Published", tone: "ok" },
  REJECTED: { label: "Changes requested", tone: "bad" },
};
