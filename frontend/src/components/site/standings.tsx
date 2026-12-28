import type { ReactNode } from "react";
import { Search } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { ListLink } from "@/components/ui/list-link";
import { cn } from "@/lib/utils";
import type { MemberRefDto } from "@/types/api";

/**
 * The parts every standings table shares: the contest ranklist, the upsolve
 * table and the season championship. The rank and the member stay in place while
 * the problems scroll sideways.
 */
export function StandingsTable({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto rounded-panel border border-border bg-surface">
      <table className="w-full border-separate border-spacing-0 text-sm tabular-nums [&_tbody_td]:border-t [&_tbody_td]:border-hairline [&_tbody_th]:border-t [&_tbody_th]:border-hairline">
        <thead className="text-meta text-fg-muted">{head}</thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function RankCell({ rank, tied = false, note }: { rank: number; tied?: boolean; note?: string }) {
  return (
    <td className={cn("w-14 min-w-14 bg-surface py-2.5 pl-4 align-middle", rank <= 3 ? "font-bold" : "text-fg-muted")}>
      {tied && <span title="Tied">=</span>}
      {rank}
      {note && <span className="block text-xs font-normal text-fg-muted">{note}</span>}
    </td>
  );
}

export function MemberCell({ member }: { member: MemberRefDto }) {
  return (
    <th scope="row" className="sticky left-0 z-[1] bg-surface py-2.5 pr-4 pl-3 text-left font-normal max-sm:border-r max-sm:border-r-hairline">
      <ListLink href={`/profile/${member.id}`} className="group flex w-max max-w-40 items-center gap-2.5 sm:max-w-64">
        <Avatar src={member.avatarUrl} name={member.name} size={28} className="max-sm:hidden" />
        <span className="min-w-0">
          <span className="block truncate font-semibold underline-offset-4 group-hover:underline">{member.name}</span>
          {member.codeforcesHandle && (
            <span className="block truncate text-xs text-fg-muted">{member.codeforcesHandle}</span>
          )}
        </span>
      </ListLink>
    </th>
  );
}

export type ProblemState = "solved" | "upsolved" | "tried" | "none";

const MARKS: Record<ProblemState, { text: string; label: string; className: string }> = {
  solved: { text: "+", label: "Solved", className: "bg-ok/15 text-ok" },
  upsolved: { text: "+", label: "Solved after the contest", className: "border border-info/60 text-info" },
  tried: { text: "−", label: "Tried, not solved", className: "bg-bad/12 text-bad" },
  none: { text: "", label: "Not tried", className: "" },
};

/** Whether one member solved one problem. */
export function ProblemMark({ state }: { state: ProblemState }) {
  const mark = MARKS[state];
  return (
    <span
      title={mark.label}
      className={cn("mx-auto flex h-7 w-9 items-center justify-center rounded-sm text-body font-bold", mark.className)}
    >
      <span aria-hidden>{mark.text}</span>
      <span className="sr-only">{mark.label}</span>
    </span>
  );
}

export function MarkLegend({ states }: { states: ProblemState[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-meta text-fg-muted" aria-hidden>
      {states.map((state) => (
        <li key={state} className="flex items-center gap-2">
          <span className={cn("flex h-5 w-7 items-center justify-center rounded-sm font-bold", MARKS[state].className)}>
            {MARKS[state].text}
          </span>
          {MARKS[state].label}
        </li>
      ))}
    </ul>
  );
}

export function MemberSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Find a member"
        aria-label="Find a member"
        className="pl-9"
      />
    </div>
  );
}

/** Whether a member's name or handle contains what was typed. */
export function matchesMember(member: MemberRefDto, query: string): boolean {
  const q = query.trim().toLowerCase();
  return !q || member.name.toLowerCase().includes(q) || Boolean(member.codeforcesHandle?.toLowerCase().includes(q));
}
