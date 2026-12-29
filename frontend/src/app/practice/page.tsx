"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";

import { CountUp } from "@/components/effects/count-up";
import { PageHeader, Section } from "@/components/site/primitives";
import { TopicStrengthChart } from "@/components/site/topic-strength-chart";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { rankColor, ratingToRank } from "@/lib/cf-ranks";
import { MIN_SOLVES_FOR_FOCUS, timeAgo, topicLabel, verdictLabel } from "@/lib/practice";
import { contestService } from "@/lib/services/contests";
import { practiceService } from "@/lib/services/practice";
import { statsService } from "@/lib/services/stats";
import { formatServerTimestamp, serverDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import type {
  MyUpsolvesDto,
  PracticeSuggestion,
  PracticeSuggestionsResponseDto,
  TopicStrengthResponse,
  TryAgainProblem,
} from "@/types/api";

const HOW_IT_WORKS = [
  {
    title: "Your solves are read from Codeforces",
    body: "Every problem you have solved there, synced on its own.",
  },
  {
    title: "Your level is worked out",
    body: "Overall and in 18 topics, from the hardest problems you have solved in each.",
  },
  {
    title: "Problems are picked to stretch you",
    body: "Mostly from your weakest topics, where you have a 40–70% chance of solving them.",
  },
];

/** `undefined` while it loads, null when it could not be loaded. */
type Loaded<T> = T | null | undefined;

function logged<T>(what: string, promise: Promise<T>): Promise<T | null> {
  return promise.catch((err) => {
    console.error(`Failed to load ${what}:`, err);
    return null;
  });
}

export default function PracticePage() {
  const userId = useAuthStore((s) => s.user?.id);
  return (
    <>
      <PageHeader
        algorithm="bfs"
        title="Practice"
        description="Problems picked from your own Codeforces history: in the topics you are weakest at, at a difficulty you can just about manage. A new mix every day."
      />
      {userId ? <MyPractice key={userId} userId={userId} /> : <SignedOut />}
    </>
  );
}

function SignedOut() {
  return (
    <Section>
      <ol className="grid gap-x-10 gap-y-8 md:grid-cols-3">
        {HOW_IT_WORKS.map((step, i) => (
          <li key={step.title}>
            <span className="flex size-10 items-center justify-center rounded-control bg-primary font-heading text-lead font-medium text-on-solid">{i + 1}</span>
            <h2 className="mt-3.5 text-lead leading-snug font-bold">{step.title}</h2>
            <p className="mt-1.5 text-body text-fg-muted text-pretty">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-panel bg-ground p-6">
        <p className="min-w-0 flex-1 basis-72 text-body">
          Sign in with your DAU account and add your Codeforces handle. Your first set is ready within minutes.
        </p>
        <Button asChild size="lg">
          <Link href="/login?next=/practice">Sign in</Link>
        </Button>
      </div>
    </Section>
  );
}

function MyPractice({ userId }: { userId: number }) {
  // Each part arrives on its own, so the problems do not wait for the slowest.
  const [picks, setPicks] = useState<Loaded<PracticeSuggestionsResponseDto>>();
  const [upsolves, setUpsolves] = useState<Loaded<MyUpsolvesDto>>();
  const [topics, setTopics] = useState<Loaded<TopicStrengthResponse>>();
  const [skipping, setSkipping] = useState<number | null>(null);

  useEffect(() => {
    let ignore = false;
    logged("practice suggestions", practiceService.getSuggestions()).then((r) => !ignore && setPicks(r));
    logged("pending upsolves", contestService.getMyUpsolves()).then((r) => !ignore && setUpsolves(r));
    logged("topic strength", statsService.getTopics(userId)).then((r) => !ignore && setTopics(r));
    return () => {
      ignore = true;
    };
  }, [userId]);

  const skip = async (problemId: number) => {
    setSkipping(problemId);
    try {
      await practiceService.skipProblem(problemId);
      // Skips cover both lists: remove it from whichever showed it.
      setPicks(
        (prev) =>
          prev && {
            ...prev,
            suggestions: prev.suggestions.filter((p) => (p.problemId ?? p.id) !== problemId),
            tryAgain: prev.tryAgain?.filter((p) => p.problemId !== problemId),
          }
      );
      toast.success("It will not be suggested again.");
    } catch (err) {
      toast.error(`Could not hide that problem. ${apiErrorMessage(err, "Try again.")}`);
    } finally {
      setSkipping(null);
    }
  };

  if (picks === undefined) {
    return (
      <Section>
        <p role="status" className="sr-only">
          Picking today&apos;s problems
        </p>
        <Skeleton className="h-28 rounded-panel" />
        <Skeleton className="mt-10 h-96" />
      </Section>
    );
  }

  if (picks?.reason === "NO_CODEFORCES_HANDLE") {
    return (
      <Section>
        <Notice
          title="Add your Codeforces handle first"
          action={
            <Button asChild>
              <Link href="/profile">Edit profile</Link>
            </Button>
          }
        >
          Your problems are picked from what you have solved there. The first set appears after the first sync, usually
          within minutes.
        </Notice>
      </Section>
    );
  }

  const tryAgain = picks?.tryAgain ?? [];

  return (
    <Section className="space-y-16">
      {picks && <Level picks={picks} topics={topics ?? null} />}

      <section>
        <Heading title="Today's problems" />
        {picks === null ? (
          <Notice tone="error" title="Could not load your problems">
            Refresh the page to try again.
          </Notice>
        ) : picks.suggestions.length === 0 ? (
          <Notice title="Nothing to suggest right now">Keep solving, or check back after the next sync.</Notice>
        ) : (
          <ul className="border-t border-hairline">
            {picks.suggestions.map((problem) => (
              <Suggestion
                key={problem.problemKey}
                problem={problem}
                skipping={skipping === (problem.problemId ?? problem.id)}
                onSkip={skip}
              />
            ))}
          </ul>
        )}
      </section>

      {picks && (
        <section>
          <Heading
            title="Try again"
            description="You have submitted to these on Codeforces and not solved them yet."
          />
          {tryAgain.length === 0 ? (
            <p className="text-body text-fg-muted">Nothing to retry. Every problem you have attempted is solved.</p>
          ) : (
            <ul className="border-t border-hairline">
              {tryAgain.map((problem) => (
                <Retry key={problem.problemId} problem={problem} skipping={skipping === problem.problemId} onSkip={skip} />
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <Heading
          title="Left over from club contests"
          description={
            upsolves?.cfSyncedAt
              ? `Problems you have not solved from contests you entered. Checked ${formatServerTimestamp(upsolves.cfSyncedAt)}.`
              : "Problems you have not solved from contests you entered."
          }
        />
        {upsolves === undefined ? (
          <Skeleton className="h-24" />
        ) : upsolves === null ? (
          <p className="text-body text-fg-muted">Could not load these. Refresh to try again.</p>
        ) : upsolves.contests.length === 0 ? (
          <p className="text-body text-fg-muted">Nothing left over.</p>
        ) : (
          <div className="space-y-8">
            {upsolves.contests.map((contest) => (
              <div key={contest.clubContestId}>
                <h3 className="text-body font-bold">
                  <Link href={`/contests/${contest.clubContestId}`} className="underline-offset-4 hover:underline">
                    {contest.name}
                  </Link>
                </h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {contest.pending.map((problem) => (
                    <li key={problem.index}>
                      <a
                        href={problem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-control border border-border px-3 py-2.5 text-sm transition-colors hover:border-hairline-strong hover:bg-surface-2"
                      >
                        <span className="font-bold">{problem.index}</span>
                        <span className="min-w-0 flex-1 truncate">{problem.name}</span>
                        <Difficulty rating={problem.rating} />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {topics && topics.reason == null && <TopicStrengthChart data={topics} />}
    </Section>
  );
}

function Heading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-5">
      <h2 className="font-heading text-2xl font-medium tracking-[-0.015em]">{title}</h2>
      {description && <p className="mt-1 text-body text-fg-muted text-pretty">{description}</p>}
    </div>
  );
}

/** The member's overall level and focus topics: what today's problems are built around. */
function Level({ picks, topics }: { picks: PracticeSuggestionsResponseDto; topics: TopicStrengthResponse | null }) {
  const levelOf = (tag: string) => topics?.topics.find((t) => t.tag === tag)?.level ?? null;
  const ratedSolves = topics?.ratedSolves ?? null;
  return (
    <div className="grid gap-x-12 gap-y-5 rounded-panel bg-surface-2 p-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
      <p>
        <span className="block text-sm text-fg-muted">Your level</span>
        <span className="font-heading text-5xl leading-none font-medium tabular-nums">{picks.overallLevel ? <CountUp value={picks.overallLevel} /> : "–"}</span>
        <span className="mt-1.5 block text-meta text-fg-muted">on the Codeforces scale</span>
      </p>
      {picks.weakTags.length > 0 ? (
        <div>
          <p className="text-body">Most of today&apos;s problems are in your weakest topics:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {picks.weakTags.map((tag) => (
              <li key={tag} className="rounded-control bg-surface px-3 py-1.5 text-sm font-semibold">
                {topicLabel(tag)}
                {levelOf(tag) != null && <span className="ml-2 font-normal text-fg-muted tabular-nums">{levelOf(tag)}</span>}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="max-w-[60ch] text-body text-pretty">
          {ratedSolves != null && ratedSolves < MIN_SOLVES_FOR_FOCUS
            ? `Today's problems match your overall level. Once you have solved ${MIN_SOLVES_FOR_FOCUS} rated problems (you have ${ratedSolves}), they start to target your weakest topics.`
            : "Today's problems match your overall level."}
        </p>
      )}
    </div>
  );
}

function Difficulty({ rating }: { rating?: number | null }) {
  if (!rating) return <span className="text-sm text-fg-muted">Unrated</span>;
  return (
    <span className="text-sm font-semibold tabular-nums" style={{ color: rankColor(ratingToRank(rating)) }}>
      {rating}
    </span>
  );
}

function Suggestion({
  problem,
  skipping,
  onSkip,
}: {
  problem: PracticeSuggestion;
  skipping: boolean;
  onSkip: (problemId: number) => void;
}) {
  const id = problem.problemId ?? problem.id;
  const reason = problem.focusTag
    ? `To build ${topicLabel(problem.focusTag)}, where your level is ${problem.focusLevel}`
    : "At your overall level";
  return (
    <ProblemRow problem={problem} chance={problem.chance} action="Solve" skipping={skipping} onSkip={id ? () => onSkip(id) : undefined}>
      {reason}
    </ProblemRow>
  );
}

function Retry({
  problem,
  skipping,
  onSkip,
}: {
  problem: TryAgainProblem;
  skipping: boolean;
  onSkip: (problemId: number) => void;
}) {
  return (
    <ProblemRow problem={problem} chance={problem.chance} action="Retry" skipping={skipping} onSkip={() => onSkip(problem.problemId)}>
      <Pill tone="bad" className="mr-2">
        {verdictLabel(problem.lastVerdict)}
      </Pill>
      {timeAgo(serverDate(problem.lastAttemptAt))}
    </ProblemRow>
  );
}

function ProblemRow({
  problem,
  chance,
  action,
  skipping,
  onSkip,
  children,
}: {
  problem: { problemKey: string; name: string; rating: number | null; url: string };
  chance?: number | null;
  action: string;
  skipping: boolean;
  onSkip?: () => void;
  children: React.ReactNode;
}) {
  return (
    <li className="grid items-center gap-x-6 gap-y-3 border-b border-hairline py-4 md:grid-cols-[minmax(0,1fr)_9rem_auto]">
      <div className="min-w-0">
        <h3 className="flex flex-wrap items-baseline gap-x-2.5 text-body font-bold">
          {problem.name}
          <span className="text-sm font-normal text-fg-muted">{problem.problemKey}</span>
          <Difficulty rating={problem.rating} />
        </h3>
        <div className="mt-0.5 text-sm text-fg-muted">{children}</div>
      </div>
      {chance != null ? (
        <div>
          <p className="text-meta text-fg-muted tabular-nums">{chance}% chance for you</p>
          <div className="mt-1.5 h-1.5 rounded-full bg-surface-3" aria-hidden>
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(4, chance))}%` }} />
          </div>
        </div>
      ) : (
        <span className="max-md:hidden" />
      )}
      <div className="flex items-center gap-1 md:justify-end">
        <Button asChild variant="outline" size="sm" className="max-md:order-first">
          <a href={problem.url} target="_blank" rel="noopener noreferrer">
            {action}
            <span className="sr-only"> {problem.name} on Codeforces</span>
            <ExternalLink aria-hidden />
          </a>
        </Button>
        {onSkip && (
          <Button variant="ghost" size="sm" onClick={onSkip} disabled={skipping} aria-label={`Do not suggest ${problem.name} again`}>
            {skipping ? "Hiding…" : "Hide"}
          </Button>
        )}
      </div>
    </li>
  );
}
