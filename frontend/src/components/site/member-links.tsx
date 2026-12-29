import { PlatformGlyph, PROFILE_ACCENT } from "@/components/site/platform-glyph";
import { PROFILE_PLATFORMS, profileUrl, type ProfilePlatformId } from "@/lib/platform-profiles";

type Linked = {
  codeforcesHandle?: string | null;
  leetcodeHandle?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
};

/** The sites someone has linked, as a row of icons. Nothing when there are none. */
export function MemberLinks({ name, member }: { name: string; member: Linked }) {
  const all: { platform: ProfilePlatformId; value: string | null | undefined }[] = [
    { platform: "codeforces", value: member.codeforcesHandle },
    { platform: "leetcode", value: member.leetcodeHandle },
    { platform: "github", value: member.githubUrl },
    { platform: "linkedin", value: member.linkedinUrl },
  ];
  const links = all.flatMap(({ platform, value }) => {
    const href = profileUrl(platform, value ?? null);
    return href ? [{ platform, href }] : [];
  });
  if (links.length === 0) return null;

  return (
    <ul className="-ml-2 flex">
      {links.map(({ platform, href }) => (
        <li key={platform}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${name} on ${PROFILE_PLATFORMS[platform].label}`}
            title={PROFILE_PLATFORMS[platform].label}
            className="flex size-9 items-center justify-center rounded-control transition-colors hover:bg-surface-3"
            style={{ color: PROFILE_ACCENT[platform] }}
          >
            <PlatformGlyph platform={platform} className="size-4" />
          </a>
        </li>
      ))}
    </ul>
  );
}
