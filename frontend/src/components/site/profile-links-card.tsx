import { ExternalLink, Plus } from "lucide-react";

import { PlatformGlyph } from "@/components/site/platform-glyph";
import { PROFILE_PLATFORMS, profileUrl, usernameFrom, type ProfilePlatformId } from "@/lib/platform-profiles";

export interface ProfileLink {
  platform: ProfilePlatformId;
  /** Stored handle or URL, whichever that platform keeps. */
  value: string | null;
  /** Shown at the end of the line when the platform has a rating. */
  rating?: number | null;
}

/**
 * The member's profile on each platform. The owner also sees which are still
 * missing; a visitor does not, since they cannot do anything about it.
 */
export function ProfileLinks({
  links,
  isOwner,
  onAdd,
}: {
  links: ProfileLink[];
  isOwner: boolean;
  onAdd: () => void;
}) {
  const linked = links.filter((l) => usernameFrom(l.platform, l.value));
  const missing = links.filter((l) => !usernameFrom(l.platform, l.value));

  if (linked.length === 0 && !isOwner) return <p className="text-sm text-fg-muted">No profiles linked yet.</p>;

  const row = "-mx-2 flex items-center gap-3 rounded-control px-2 py-2.5 text-sm transition-colors hover:bg-surface-2";
  return (
    <ul className="divide-y divide-hairline">
      {linked.map(({ platform, value, rating }) => (
        <li key={platform}>
          <a href={profileUrl(platform, value) ?? undefined} target="_blank" rel="noopener noreferrer" className={row}>
            <PlatformGlyph platform={platform} className="size-4 shrink-0 text-fg-muted" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{usernameFrom(platform, value)}</span>
              <span className="block text-meta text-fg-muted">{PROFILE_PLATFORMS[platform].label}</span>
            </span>
            {typeof rating === "number" && rating > 0 && <span className="font-semibold tabular-nums">{rating}</span>}
            <ExternalLink className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />
          </a>
        </li>
      ))}
      {isOwner &&
        missing.map(({ platform }) => (
          <li key={platform}>
            <button type="button" onClick={onAdd} className={`${row} w-[calc(100%+1rem)] text-left text-fg-muted`}>
              <PlatformGlyph platform={platform} className="size-4 shrink-0" />
              <span className="flex-1">Add {PROFILE_PLATFORMS[platform].label}</span>
              <Plus className="size-4 shrink-0" aria-hidden />
            </button>
          </li>
        ))}
    </ul>
  );
}
