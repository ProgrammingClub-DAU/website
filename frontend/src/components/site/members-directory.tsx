
import { Tilt } from "@/components/effects/tilt";
import { MemberLinks } from "@/components/site/member-links";
import { Avatar } from "@/components/ui/avatar";
import { ListLink } from "@/components/ui/list-link";
import { getClubRoleLabel } from "@/lib/club-roles";
import { cn } from "@/lib/utils";
import type { ClubRole, PublicMember } from "@/types/api";

const CORE_ORDER: ClubRole[] = ["CONVENOR", "DEPUTY_CONVENOR", "CORE", "ASSOCIATE_CORE"];

/**
 * The people who run the club, by post. The convenors lead at a larger size;
 * the rest follow in the order the club lists its posts.
 */
export function MembersDirectory({ team }: { team: PublicMember[] }) {
  const leads = pick(team, ["CONVENOR", "DEPUTY_CONVENOR"]);
  const core = pick(team, ["CORE", "ASSOCIATE_CORE"]);
  const reps = pick(team, ["BATCH_REPRESENTATIVE"]);
  const listed = new Set([...leads, ...core, ...reps].map((m) => m.id));
  const others = team.filter((m) => !listed.has(m.id));

  return (
    <div className="space-y-14">
      {leads.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {leads.map((member) => (
            <li key={member.id}>
              <Tilt degrees={7} className="relative flex items-center gap-5 rounded-panel border border-border bg-ground p-5 sm:p-6">
              <Avatar src={member.avatarUrl} name={member.name} size={96} className="max-sm:!size-20" />
              <div className="min-w-0">
                <h2 className="text-xl leading-tight font-bold">
                  <ListLink href={`/profile/${member.id}`} className="underline-offset-4 hover:underline">
                    {member.name}
                  </ListLink>
                </h2>
                <p className="mt-0.5 text-sm font-semibold text-primary">{getClubRoleLabel(member.clubRole!)}</p>
                <div className="mt-2">
                  <MemberLinks name={member.name} member={member} />
                </div>
              </div>
              </Tilt>
            </li>
          ))}
        </ul>
      )}
      <Group title="Core team" members={core} />
      <Group title="Batch representatives" members={reps} />
      <Group title="Committee members" members={others} />
    </div>
  );
}

function pick(team: PublicMember[], roles: ClubRole[]): PublicMember[] {
  return team
    .filter((m) => m.clubRole && roles.includes(m.clubRole))
    .sort((a, b) => CORE_ORDER.indexOf(a.clubRole!) - CORE_ORDER.indexOf(b.clubRole!) || a.id - b.id);
}

function Group({ title, members }: { title: string; members: PublicMember[] }) {
  if (members.length === 0) return null;
  return (
    <section className="reveal">
      <h2 className="font-heading text-2xl font-medium tracking-[-0.015em]">{title}</h2>
      <ul className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((member) => (
          <PersonRow
            key={member.id}
            name={member.name}
            avatarUrl={member.avatarUrl}
            href={`/profile/${member.id}`}
            line={member.clubRole ? getClubRoleLabel(member.clubRole) : "Member"}
            links={member}
          />
        ))}
      </ul>
    </section>
  );
}

/** One person: photo, name, their post, and their links. The site's builders have no post here. */
export function PersonRow({
  name,
  avatarUrl,
  href,
  line,
  links,
}: {
  name: string;
  avatarUrl?: string | null;
  href?: string;
  line?: string;
  links?: Pick<PublicMember, "codeforcesHandle" | "leetcodeHandle" | "githubUrl" | "linkedinUrl">;
}) {
  return (
    <li className={cn("flex gap-4", !line && "items-center")}>
      <Avatar src={avatarUrl} name={name} size={64} />
      <div className="min-w-0">
        <h3 className="text-body leading-snug font-bold">
          {href ? (
            <ListLink href={href} className="underline-offset-4 hover:underline">
              {name}
            </ListLink>
          ) : (
            name
          )}
        </h3>
        {line && <p className="text-sm text-fg-muted text-pretty">{line}</p>}
        {links && <MemberLinks name={name} member={links} />}
      </div>
    </li>
  );
}
