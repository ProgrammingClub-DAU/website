"use client";

import { useState } from "react";

import {
  MarkLegend,
  matchesMember,
  MemberCell,
  MemberSearch,
  ProblemMark,
  StandingsTable,
  type ProblemState,
} from "@/components/site/standings";
import type { UpsolveMatrixDto, UpsolveStatus } from "@/types/api";

const STATE: Record<UpsolveStatus, ProblemState> = {
  SOLVED_IN_CONTEST: "solved",
  UPSOLVED: "upsolved",
  UNSOLVED: "none",
};

/** Who went back and solved what they missed. */
export function UpsolveMatrix({ data }: { data: UpsolveMatrixDto }) {
  const [search, setSearch] = useState("");
  const rows = data.rows.filter((r) => matchesMember(r.member, search));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-[62ch] text-sm text-fg-muted text-pretty">
          Upsolving is going back to the problems you missed. This table is updated once a day for 30 days after the
          contest.
        </p>
        <MemberSearch value={search} onChange={setSearch} />
      </div>
      <StandingsTable
        head={
          <tr>
            <th className="sticky left-0 z-[1] bg-surface py-3 pl-3 text-left font-medium">Member</th>
            {data.problems.map((problem) => (
              <th key={problem.index} title={problem.name} className="px-2 py-3 text-center align-top font-medium">
                <span className="block font-bold text-foreground">{problem.index}</span>
                {problem.rating && <span className="block text-xs">{problem.rating}</span>}
                {problem.upsolveRate != null && (
                  <span className="block text-xs text-info" title="Share of those who missed it who went back and solved it">
                    {Math.round(problem.upsolveRate * 100)}% upsolved
                  </span>
                )}
              </th>
            ))}
          </tr>
        }
      >
        {rows.length === 0 ? (
          <tr>
            <td colSpan={1 + data.problems.length} className="px-4 py-10 text-center text-fg-muted">
              {search ? `Nobody here matches “${search}”.` : "No participants recorded yet."}
            </td>
          </tr>
        ) : (
          rows.map((row) => (
            <tr key={row.member.id}>
              <MemberCell member={row.member} />
              {row.cells.map((status, i) => (
                <td key={data.problems[i]?.index ?? i} className="px-2">
                  <ProblemMark state={STATE[status]} />
                </td>
              ))}
            </tr>
          ))
        )}
      </StandingsTable>
      <MarkLegend states={["solved", "upsolved"]} />
    </div>
  );
}
