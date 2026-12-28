import Link from "next/link";

import { RatingGraph } from "@/components/site/rating-graph";
import { Avatar } from "@/components/ui/avatar";
import { cn, formatServerTimestamp } from "@/lib/utils";
import type { CompareMemberDetail, CompareResult } from "@/types/api";

/** Each side keeps one colour through the page: the header, the bars and the graph. */
const SIDE = { a: "var(--info)", b: "var(--medal)" };

export function CompareView({ data }: { data: CompareResult }) {
  const { memberA: a, memberB: b, headToHead } = data;
  const [firstA, firstB] = [a.name.split(" ")[0], b.name.split(" ")[0]];
  const met = headToHead.aAhead + headToHead.ties + headToHead.bAhead;

  const lines: { label: string; a: number | null | undefined; b: number | null | undefined }[] = [
    { label: "Codeforces rating", a: a.rating, b: b.rating },
    { label: "LeetCode rating", a: a.leetcodeRating, b: b.leetcodeRating },
    { label: "Problems solved", a: a.allTime.overall.solved, b: b.allTime.overall.solved },
    { label: "Solved this year", a: a.year.overall.solved, b: b.year.overall.solved },
    { label: "Contests", a: a.allTime.overall.contests, b: b.allTime.overall.contests },
    { label: "Contests this year", a: a.year.overall.contests, b: b.year.overall.contests },
    {
      label: "Average problem rating",
      a: a.allTime.codeforces?.avgProblemRating,
      b: b.allTime.codeforces?.avgProblemRating,
    },
  ];

  const series = [
    { member: a, color: SIDE.a },
    { member: b, color: SIDE.b },
  ]
    .map(({ member, color }) => ({
      platform: "CODEFORCES" as const,
      points: member.ratingHistoryCf,
      label: member.name,
      color,
    }))
    .filter((s) => s.points.length > 0);

  return (
    <div className="space-y-14">
      <div className="mx-auto max-w-3xl">
        <div className="grid grid-cols-2 gap-4 border-b border-hairline pb-5">
          <Side member={a} color={SIDE.a} />
          <Side member={b} color={SIDE.b} right />
        </div>
        <table className="w-full text-sm tabular-nums">
          <caption className="sr-only">
            {a.name} and {b.name}, side by side
          </caption>
          <tbody>
            {lines.map((line) => (
              <Line key={line.label} {...line} />
            ))}
          </tbody>
        </table>
      </div>

      <section>
        <h2 className="font-heading text-xl font-medium tracking-[-0.01em]">Contests they both entered</h2>
        {met === 0 ? (
          <p className="mt-2 text-sm text-fg-muted">They have not met in a rated Codeforces contest yet.</p>
        ) : (
          <>
            <p className="mt-2 text-body text-fg-muted">
              {met} {met === 1 ? "contest" : "contests"}: {firstA} finished ahead in {headToHead.aAhead}, {firstB} in{" "}
              {headToHead.bAhead}
              {headToHead.ties > 0 && `, and they tied in ${headToHead.ties}`}.
            </p>
            <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
              <span style={{ flexGrow: headToHead.aAhead, background: SIDE.a }} />
              <span style={{ flexGrow: headToHead.ties }} className="bg-surface-3" />
              <span style={{ flexGrow: headToHead.bAhead, background: SIDE.b }} />
            </div>
            <div className="mt-6 max-h-[28rem] overflow-auto rounded-panel border border-border bg-surface">
              <table className="w-full text-sm tabular-nums">
                <thead className="sticky top-0 bg-surface text-meta text-fg-muted">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Contest</th>
                    <th className="px-4 py-3 text-right font-medium">{firstA}</th>
                    <th className="px-4 py-3 text-right font-medium">{firstB}</th>
                  </tr>
                </thead>
                <tbody>
                  {headToHead.sharedContests.map((contest) => (
                    <tr key={contest.contestId} className="border-t border-hairline">
                      <td className="px-4 py-2.5">
                        {contest.contestName}
                        <span className="block text-meta text-fg-muted">
                          {formatServerTimestamp(contest.startedAt, { day: "numeric", month: "short", year: "numeric" })}
                        </span>
                      </td>
                      <td className={cn("px-4 text-right", contest.aRank < contest.bRank ? "font-bold" : "text-fg-muted")}>
                        {contest.aRank.toLocaleString("en-IN")}
                      </td>
                      <td className={cn("px-4 text-right", contest.bRank < contest.aRank ? "font-bold" : "text-fg-muted")}>
                        {contest.bRank.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {series.length > 0 && (
        <section>
          <h2 className="mb-5 font-heading text-xl font-medium tracking-[-0.01em]">Codeforces rating over time</h2>
          <RatingGraph series={series} />
        </section>
      )}
    </div>
  );
}

function Side({ member, color, right = false }: { member: CompareMemberDetail; color: string; right?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center", right && "items-end text-right sm:flex-row-reverse")}>
      <span className="w-fit rounded-full p-[3px]" style={{ background: color }}>
        <Avatar src={member.avatarUrl} name={member.name} size={56} className="ring-2 ring-background" />
      </span>
      <div className="min-w-0">
        <Link href={`/profile/${member.id}`} className="block text-lead leading-tight font-bold underline-offset-4 hover:underline">
          {member.name}
        </Link>
        {member.codeforcesHandle && <p className="truncate text-meta text-fg-muted">{member.codeforcesHandle}</p>}
      </div>
    </div>
  );
}

function Line({ label, a, b }: { label: string; a: number | null | undefined; b: number | null | undefined }) {
  const max = Math.max(a ?? 0, b ?? 0) || 1;
  const value = (own: number | null | undefined, other: number | null | undefined) => (
    <span className={cn("font-heading text-lead", own != null && own > (other ?? 0) ? "font-medium" : "text-fg-muted")}>
      {own == null ? "–" : Math.round(own).toLocaleString("en-IN")}
    </span>
  );
  return (
    <tr className="border-b border-hairline">
      <td className="w-[36%] py-3">
        {value(a, b)}
        <span className="mt-1 flex h-1.5 justify-end rounded-full bg-surface-2" aria-hidden>
          <span className="rounded-full" style={{ width: `${((a ?? 0) / max) * 100}%`, background: SIDE.a }} />
        </span>
      </td>
      <th scope="row" className="px-3 py-3 text-center text-meta font-medium text-fg-muted">
        {label}
      </th>
      <td className="w-[36%] py-3 text-right">
        {value(b, a)}
        <span className="mt-1 flex h-1.5 rounded-full bg-surface-2" aria-hidden>
          <span className="rounded-full" style={{ width: `${((b ?? 0) / max) * 100}%`, background: SIDE.b }} />
        </span>
      </td>
    </tr>
  );
}
