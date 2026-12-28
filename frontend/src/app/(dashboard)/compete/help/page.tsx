import Link from "next/link";

import { BingoTabs } from "@/components/compete/bingo-tabs";
import { PageHeader, Section } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";

/** Written from what the server does (CompeteMatchService). Change them together. */
const RULES = [
  {
    title: "Classic mode",
    body: "The first team to solve a problem takes its square and keeps it for the rest of the match.",
  },
  {
    title: "Replace mode",
    body: "The solved problem is swapped for a harder one, and the square can be taken again by whoever solves the new one. How much harder each time is up to you, from 100 rating points.",
  },
  {
    title: "Winning",
    body: "The first full row, column or diagonal wins, and the match ends there. If the time runs out first, the team with the most squares wins.",
  },
  {
    title: "Which problems appear",
    body: "Random Codeforces problems in the rating range you set. When the match is created, problems that any player has already solved are left out.",
  },
  {
    title: "How solves are counted",
    body: "Only submissions made after the start count. Keep the match page open: it checks Codeforces every 20 seconds from your browser, and reports solves for everyone playing.",
  },
  {
    title: "Planned: partial scoring",
    body: "A mode with points for subtasks, as in the IOI, is planned. It is not available yet.",
  },
];

export default function BingoRulesPage() {
  return (
    <>
      <PageHeader title="Rules" description="How a match is played, scored and won.">
        <BingoTabs active="help" />
      </PageHeader>
      <Section>
        <dl className="border-t border-hairline">
          {RULES.map((rule) => (
            <div key={rule.title} className="grid gap-x-10 gap-y-1 border-b border-hairline py-5 md:grid-cols-[15rem_minmax(0,1fr)]">
              <dt className="text-body font-bold">{rule.title}</dt>
              <dd className="max-w-[66ch] text-body text-fg-muted text-pretty">{rule.body}</dd>
            </div>
          ))}
        </dl>
        <Button asChild className="mt-8">
          <Link href="/compete/create">Start a match</Link>
        </Button>
      </Section>
    </>
  );
}
