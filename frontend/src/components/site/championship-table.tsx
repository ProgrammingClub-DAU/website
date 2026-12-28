"use client";

import { useState } from "react";

import { matchesMember, MemberCell, MemberSearch, RankCell, StandingsTable } from "@/components/site/standings";
import { ListLink } from "@/components/ui/list-link";
import { cn } from "@/lib/utils";
import type { ChampionshipDto } from "@/types/api";

/** A season's table: points from every contest, and which of them count. */
export function ChampionshipTable({ data }: { data: ChampionshipDto }) {
  const [search, setSearch] = useState("");
  const rows = data.rows.filter((r) => matchesMember(r.member, search));
  // Every row lists the same contests, in the same order.
  const contests = data.rows[0]?.breakdown ?? [];

  return (
    <div className="space-y-4">
      <MemberSearch value={search} onChange={setSearch} />
      <StandingsTable
        head={
          <tr>
            <th className="py-3 pl-4 text-left font-medium">Rank</th>
            <th className="sticky left-0 z-[1] bg-surface py-3 pl-3 text-left font-medium">Member</th>
            <th className="px-3 py-3 text-right font-medium">Total</th>
            <th className="px-3 py-3 text-right font-medium" title="Contests this member scored in">
              Scored in
            </th>
            <th className="px-3 py-3 text-right font-medium">Best rank</th>
            {contests.map((contest) => (
              <th key={contest.clubContestId} className="px-3 py-3 text-right font-medium">
                <ListLink
                  href={`/contests/${contest.clubContestId}`}
                  title={contest.contestName}
                  className="ml-auto block max-w-32 truncate underline-offset-4 hover:underline"
                >
                  {contest.contestName}
                </ListLink>
              </th>
            ))}
          </tr>
        }
      >
        {rows.length === 0 ? (
          <tr>
            <td colSpan={5 + contests.length} className="px-4 py-10 text-center text-fg-muted">
              {search ? `Nobody here matches “${search}”.` : "No standings yet. They appear after the first contest."}
            </td>
          </tr>
        ) : (
          rows.map((row) => (
            <tr key={row.member.id}>
              <RankCell rank={row.rank} />
              <MemberCell member={row.member} />
              <td className="px-3 text-right text-body font-bold">{row.total}</td>
              <td className="px-3 text-right">{row.contestsWithPoints}</td>
              <td className="px-3 text-right">{row.bestRank > 0 ? row.bestRank : "–"}</td>
              {row.breakdown.map((part) => (
                <td
                  key={part.clubContestId}
                  title={part.points > 0 ? `Rank ${part.clubRank}${part.counted ? "" : ", not counted"}` : undefined}
                  className={cn("px-3 text-right", part.counted && part.points > 0 ? "font-semibold" : "text-fg-muted", !part.counted && part.points > 0 && "line-through")}
                >
                  {part.points > 0 ? part.points : "–"}
                </td>
              ))}
            </tr>
          ))
        )}
      </StandingsTable>
      {data.season.countBest != null && (
        <p className="text-meta text-fg-muted">Scores struck through are outside a member&apos;s best {data.season.countBest}, so they do not count.</p>
      )}
    </div>
  );
}
