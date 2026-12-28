import { PersonRow } from "@/components/site/members-directory";
import { SectionHeader } from "@/components/site/primitives";
import { SITE_BUILDERS } from "@/lib/content/credits";
import { site } from "@/lib/site";
import type { PublicMember } from "@/types/api";

const key = (name: string) => name.trim().toLowerCase();

/** Who built this site. Matched to a member account by name, for the photo and links. */
export function WebsiteDeveloperCredits({ creators }: { creators: PublicMember[] }) {
  return (
    <section id="credits" className="scroll-mt-20 border-t border-hairline pt-12">
      <SectionHeader
        title="Who built this website"
        description="Students of the club, who still maintain it. The code is open to contributions."
        action={{ href: `${site.github}/website`, label: "View the code on GitHub" }}
      />
      <ul className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
        {SITE_BUILDERS.map((name) => {
          const account = creators.find(
            (c) => key(c.name).includes(key(name)) || key(name).includes(key(c.name))
          );
          return (
            <PersonRow
              key={name}
              name={account?.name ?? name}
              avatarUrl={account?.avatarUrl}
              href={account && `/profile/${account.id}`}
              links={account}
            />
          );
        })}
      </ul>
    </section>
  );
}
