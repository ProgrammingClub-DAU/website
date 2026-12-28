"use client";

import { useMemo, useState } from "react";

import {
  MarkLegend,
  matchesMember,
  MemberCell,
  MemberSearch,
  ProblemMark,
  RankCell,
  StandingsTable,
} from "@/components/site/standings";
import { ListLink } from "@/components/ui/list-link";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { ACADEMIC_YEAR_LABELS, type AcademicYear, type ClubContestDetailDto, type RanklistRowDto } from "@/types/api";

type Division = "ALL" | AcademicYear;

const YEARS: AcademicYear[] = ["FIRST_YEAR", "SECOND_YEAR_ONWARDS"];

/** A row with its rank among the rows shown, which for a division is the division rank. */
interface ShownRow {
  row: RanklistRowDto;
  rank: number;
  tied: boolean;
}

/**
 * Ranks rows that are already in club order. Members tied in the club ranklist
 * stay tied; the next distinct rank skips, as in the club ranklist itself.
 */
function rankWithin(rows: RanklistRowDto[]): ShownRow[] {
  const ranked: ShownRow[] = [];
  rows.forEach((row, i) => {
    const prev = ranked[i - 1];
    const rank = prev && prev.row.rank === row.rank ? prev.rank : i + 1;
    ranked.push({ row, rank, tied: false });
  });
  ranked.forEach((r, i) => {
    r.tied = ranked[i - 1]?.rank === r.rank || ranked[i + 1]?.rank === r.rank;
  });
  return ranked;
}

export function RanklistTable({ data }: { data: ClubContestDetailDto }) {
  const [search, setSearch] = useState("");
  const [division, setDivision] = useState<Division>("ALL");

  // Sorted here so the division ranks below never depend on the order it came in.
  const boards = useMemo(() => {
    const ordered = [...data.rows].sort((a, b) => a.rank - b.rank);
    const year = (y: AcademicYear) => rankWithin(ordered.filter((r) => r.member.academicYear === y));
    return { ALL: rankWithin(ordered), FIRST_YEAR: year("FIRST_YEAR"), SECOND_YEAR_ONWARDS: year("SECOND_YEAR_ONWARDS") };
  }, [data.rows]);
  const yearNotSet = data.rows.filter((r) => !r.member.academicYear).length;
  const hasDivisions = boards.FIRST_YEAR.length + boards.SECOND_YEAR_ONWARDS.length > 0;
  const shown = boards[division].filter(({ row }) => matchesMember(row.member, search));

  return (
    <div className="space-y-8">
      {/* The club gives first years and everyone else separate prizes. */}
      {hasDivisions && (
        <div>
          <div className="grid gap-x-10 gap-y-6 rounded-panel bg-surface-2 p-5 md:grid-cols-2">
            {YEARS.map((year) => (
              <Podium key={year} title={ACADEMIC_YEAR_LABELS[year]} top={boards[year].filter((r) => r.rank <= 3)} />
            ))}
          </div>
          {yearNotSet > 0 && (
            <p className="mt-2 text-meta text-fg-muted">
              {yearNotSet === 1 ? "1 participant has" : `${yearNotSet} participants have`} not set a year of study, so
              they are in neither top 3.
            </p>
          )}
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {hasDivisions && (
            <Segmented
              label="Show ranking for"
              value={division}
              onChange={setDivision}
              options={[
                { value: "ALL", label: "Everyone", count: boards.ALL.length },
                ...YEARS.map((y) => ({ value: y, label: ACADEMIC_YEAR_LABELS[y], count: boards[y].length })),
              ]}
            />
          )}
          <MemberSearch value={search} onChange={setSearch} />
        </div>

        <StandingsTable
          head={
            <tr>
              <th className="py-3 pl-4 text-left font-medium">Rank</th>
              <th className="sticky left-0 z-[1] bg-surface py-3 pl-3 text-left font-medium">Member</th>
              <th className="px-3 py-3 text-right font-medium">Solved</th>
              <th className="px-3 py-3 text-right font-medium">Points</th>
              <th className="px-3 py-3 text-right font-medium">Penalty</th>
              {data.problems.map((problem) => (
                <th key={problem.index} title={problem.name} className="px-1.5 py-3 text-center font-medium">
                  <span className="block font-bold text-foreground">{problem.index}</span>
                  {problem.rating && <span className="block text-xs">{problem.rating}</span>}
                </th>
              ))}
            </tr>
          }
        >
          {shown.length === 0 ? (
            <tr>
              <td colSpan={5 + data.problems.length} className="px-4 py-10 text-center text-fg-muted">
                {search ? `Nobody here matches “${search}”.` : "No standings recorded yet."}
              </td>
            </tr>
          ) : (
            shown.map(({ row, rank, tied }) => (
              <tr key={row.member.id}>
                <RankCell rank={rank} tied={tied} note={division !== "ALL" ? `club ${row.rank}` : undefined} />
                <MemberCell member={row.member} />
                <td className="px-3 text-right font-bold">{row.solvedCount}</td>
                <td className="px-3 text-right">{row.cfPoints}</td>
                <td className="px-3 text-right text-fg-muted">{row.penalty}</td>
                {row.cells.map((cell) => (
                  <td key={cell.problemIndex} className="px-1.5">
                    <ProblemMark state={cell.solved ? "solved" : cell.attempted ? "tried" : "none"} />
                  </td>
                ))}
              </tr>
            ))
          )}
        </StandingsTable>
        <MarkLegend states={["solved", "tried"]} />
      </div>
    </div>
  );
}

function Podium({ title, top }: { title: string; top: ShownRow[] }) {
  return (
    <section aria-label={`Top 3, ${title}`}>
      <h3 className="text-body font-bold">Top 3, {title}</h3>
      {top.length === 0 ? (
        <p className="mt-2 text-sm text-fg-muted">Nobody from this group took part.</p>
      ) : (
        <ol className="mt-2 divide-y divide-hairline">
          {top.map(({ row, rank, tied }) => (
            <li key={row.member.id} className="flex items-baseline gap-3 py-2 text-sm">
              <span className={cn("w-5 font-heading text-lead font-medium tabular-nums", rank === 1 && "text-medal")}>{rank}</span>
              <ListLink
                href={`/profile/${row.member.id}`}
                className="min-w-0 flex-1 truncate font-semibold underline-offset-4 hover:underline"
              >
                {row.member.name}
              </ListLink>
              <span className="shrink-0 text-fg-muted tabular-nums">
                {tied && "tied, "}
                {row.solvedCount} solved
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
