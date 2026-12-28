import Link from "next/link";

import { BingoExample } from "@/components/compete/bingo-example";
import { BingoTabs } from "@/components/compete/bingo-tabs";
import { JoinMatch } from "@/components/compete/join-match";
import { PageHeader, Section, SectionHeader } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";

const STEPS = [
  { title: "Set up the board", body: "Pick a grid from 3×3 to 6×6 and a rating range. It is filled with random Codeforces problems." },
  { title: "Add the teams", body: "Two to eight teams, each with one or more Codeforces handles. Playing 1v1 works too." },
  { title: "Solve on Codeforces", body: "Submit there as usual. The first team to solve a problem takes its square." },
  { title: "Get a line", body: "A full row, column or diagonal wins. If time runs out, the most squares wins." },
];

export default function BingoPage() {
  return (
    <>
      <PageHeader
        algorithm="knight"
        title="CP Bingo"
        description="Race friends to a line of solved Codeforces problems on a shared grid."
      >
        <BingoTabs active="home" />
      </PageHeader>

      <Section className="grid items-center gap-x-16 gap-y-12 pb-18 lg:grid-cols-2">
        <div>
          <ol className="space-y-6">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-5">
                <span className="w-6 shrink-0 font-heading text-2xl leading-tight font-medium text-primary">{i + 1}</span>
                <div>
                  <h2 className="text-lead font-bold">{step.title}</h2>
                  <p className="mt-0.5 max-w-[48ch] text-body text-fg-muted text-pretty">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <Button asChild size="lg" className="mt-9">
            <Link href="/compete/create">Start a match</Link>
          </Button>
        </div>
        <Example />
      </Section>

      <Section className="reveal grid gap-x-16 gap-y-5 pb-20 lg:grid-cols-2">
        <SectionHeader title="Have a match code?" description="It is the six letters at the end of a match's link." />
        <JoinMatch />
        <p className="text-meta text-fg-muted lg:col-span-2">
          Based on{" "}
          <a
            href="https://github.com/hocln/bingo-cp"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Bingo CP by hocln
          </a>
          .
        </p>
      </Section>
    </>
  );
}

function Example() {
  return (
    <figure>
      <BingoExample />
      <figcaption className="mt-3 text-sm text-fg-muted">Blue wins with a diagonal. Each square is one problem, shown by its rating.</figcaption>
    </figure>
  );
}
