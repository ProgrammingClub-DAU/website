import Link from "next/link";

import { Spotlight } from "@/components/effects/spotlight";
import { Section } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** An illustration of the practice page, not a member's data. */
const EXAMPLE = [
  { topic: "Greedy", level: 1520, focus: false },
  { topic: "Math", level: 1430, focus: false },
  { topic: "Graphs", level: 1260, focus: true },
  { topic: "DP", level: 1150, focus: true },
] as const;
const scale = (level: number) => ((level - 800) / (1700 - 800)) * 100;

/** What the practice page does, with an example of it. */
export function SmartPracticeTeaser() {
  return (
    <Section className="pt-14">
      <Spotlight data-hue="green" className="dark grid gap-10 rounded-panel bg-feature text-on-feature p-6 md:p-10 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16">
        <span aria-hidden className="runs-round" />
        <div>
          <h2 className="font-heading text-[clamp(1.5rem,2.8vw,2rem)] leading-tight font-medium tracking-[-0.015em]">
            Not sure what to solve next?
          </h2>
          <p className="mt-3 max-w-[54ch] text-body text-on-feature-muted text-pretty">
            Link your Codeforces handle and practice works out your level in 18 topics from what you have already
            solved. Each day it picks problems from your weakest ones that you have a 40–70% chance of solving, and
            brings back the ones you tried and missed.
          </p>
          <Button asChild className="mt-6">
            <Link href="/practice">Open practice</Link>
          </Button>
        </div>

        <figure className="rounded-panel bg-surface p-5">
          <ul className="space-y-3.5">
            {EXAMPLE.map(({ topic, level, focus }) => (
              <li key={topic} className="grid grid-cols-[4.5rem_1fr_2.75rem] items-center gap-3 text-sm">
                <span className="font-medium">{topic}</span>
                <span className="h-2 overflow-hidden rounded-full bg-surface-3">
                  <span
                    className={cn("block h-full rounded-full", focus ? "bg-warn" : "bg-primary")}
                    style={{ width: `${scale(level)}%` }}
                  />
                </span>
                <span className="text-right text-fg-muted tabular-nums">{level}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 border-t border-hairline pt-4">
            <p className="text-sm font-semibold">Next: a DP problem rated 1200</p>
            <p className="mt-0.5 text-meta text-fg-muted">DP is your weakest topic. About 43% chance.</p>
          </div>
          <figcaption className="mt-4 text-xs text-fg-subtle">An example of what a member sees.</figcaption>
        </figure>
      </Spotlight>
    </Section>
  );
}
