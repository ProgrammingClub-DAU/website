// Rendered per request, never at build time; the data is cached for 60 seconds
// (lib/public-data.ts), so a visit does not wait on the backend.
export const dynamic = "force-dynamic";

import type { Metadata } from "next";

import { MembersDirectory } from "@/components/site/members-directory";
import { PageHeader, Section } from "@/components/site/primitives";
import { WebsiteDeveloperCredits } from "@/components/site/website-developer-credits";
import { Notice } from "@/components/ui/notice";
import { getPublicPlatformCreators, getPublicTeam } from "@/lib/public-data";
import type { PublicMember } from "@/types/api";

export const metadata: Metadata = {
  title: "Committee",
  description: "The committee that runs the Programming Club @ DAU this term, and the students who built this website.",
};

export default async function MembersPage() {
  const [team, creators] = await Promise.all([
    getPublicTeam().catch((error): PublicMember[] | null => {
      console.error("Members page: could not load the committee:", error);
      return null;
    }),
    getPublicPlatformCreators().catch((): PublicMember[] => []),
  ]);

  return (
    <>
      <PageHeader
        algorithm="percolation"
        title="Committee"
        description="The committee for the 2026–27 term. Reach out to any of them about joining, contests or events."
      />
      <Section className="space-y-16">
        {team === null ? (
          <Notice tone="error" title="Could not load the committee">
            The server may be waking up. Refresh in a few seconds.
          </Notice>
        ) : team.length === 0 ? (
          <Notice title="No committee members listed yet" />
        ) : (
          <MembersDirectory team={team} />
        )}
        <WebsiteDeveloperCredits creators={creators} />
      </Section>
    </>
  );
}
