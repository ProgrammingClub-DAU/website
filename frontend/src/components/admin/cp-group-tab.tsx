"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, NotebookPen, UserPlus } from "lucide-react";

import { AddStudentsSheet } from "@/components/admin/cp-group-add";
import { AdminBody, AdminHeader, SearchInput, usePaging } from "@/components/admin/ui";
import { CountUp } from "@/components/effects/count-up";
import { Spotlight } from "@/components/effects/spotlight";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { Segmented } from "@/components/ui/segmented";
import { apiErrorMessage } from "@/lib/api-error";
import { rankColor, ratingToRank } from "@/lib/cf-ranks";
import { daysSinceIst, INACTIVE_DAYS, lastActiveText, needsNudge, signed } from "@/lib/cp-group";
import { cpGroupService } from "@/lib/services/cp-group";
import { cn } from "@/lib/utils";
import type { CpGroupMemberRow } from "@/types/api";

type SortKey = "name" | "batch" | "cf7" | "cf30" | "cfAll" | "lc7" | "lc30" | "lcAll" | "rating" | "contests" | "lastActive";
type Show = "all" | "active" | "inactive";

/** The value a column sorts by; missing values sort last either way. */
const SORT_VALUE: Record<SortKey, (r: CpGroupMemberRow) => number | string | null> = {
  name: (r) => r.name.toLowerCase(),
  batch: (r) => r.batchYear,
  cf7: (r) => (r.codeforcesHandle ? r.cfSolved7d : null),
  cf30: (r) => (r.codeforcesHandle ? r.cfSolved30d : null),
  cfAll: (r) => (r.codeforcesHandle ? r.cfSolvedAll : null),
  lc7: (r) => r.lcSolved7d,
  lc30: (r) => r.lcSolved30d,
  lcAll: (r) => r.lcSolvedAll,
  rating: (r) => r.cfRating,
  contests: (r) => r.contests30d,
  lastActive: (r) => {
    const days = daysSinceIst(r.lastActiveOn);
    return days == null ? null : -days;
  },
};

const isIdle = (r: CpGroupMemberRow) => needsNudge(daysSinceIst(r.lastActiveOn));
const weekOf = (r: CpGroupMemberRow) => r.cfSolved7d + (r.lcSolved7d ?? 0);
const hrefOf = (r: CpGroupMemberRow) => `/admin/cp-practice/${r.userId}`;

/**
 * Who is in the group and how each has done over the last 7 and 30 days.
 * Admins only, end to end: the API refuses everyone else.
 */
export function CpGroupTab() {
  const [rows, setRows] = useState<CpGroupMemberRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [batch, setBatch] = useState("all");
  const [show, setShow] = useState<Show>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "cf7", desc: true });
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let ignore = false;
    cpGroupService
      .list()
      .then((list) => !ignore && setRows(list))
      .catch((err) => !ignore && setError(apiErrorMessage(err, "Reload the page to try again.")));
    return () => {
      ignore = true;
    };
  }, [version]);

  const batches = useMemo(() => {
    const counts = new Map<number, number>();
    rows?.forEach((r) => counts.set(r.batchYear, (counts.get(r.batchYear) ?? 0) + 1));
    return [...counts].sort((a, b) => a[0] - b[0]);
  }, [rows]);
  // The figures follow the batch picked, so choosing 2029 reads as that batch.
  const inBatch = useMemo(() => (rows ?? []).filter((r) => batch === "all" || String(r.batchYear) === batch), [rows, batch]);

  const matching = useMemo(() => {
    const q = search.trim().toLowerCase();
    const value = SORT_VALUE[sort.key];
    return inBatch
      .filter((r) => show === "all" || isIdle(r) === (show === "inactive"))
      .filter((r) => !q || [r.name, r.email, r.codeforcesHandle, r.leetcodeHandle].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => {
        const va = value(a);
        const vb = value(b);
        if (va == null || vb == null) return va === vb ? a.name.localeCompare(b.name) : va == null ? 1 : -1;
        const order = va < vb ? -1 : va > vb ? 1 : a.name.localeCompare(b.name);
        return sort.desc ? -order : order;
      });
  }, [inBatch, show, search, sort]);
  const { shown, pager } = usePaging(matching, 30, `${batch}|${show}|${search}|${sort.key}|${sort.desc}`);
  const idle = inBatch.filter(isIdle).length;

  const addButton = (
    <Button onClick={() => setAdding(true)}>
      <UserPlus aria-hidden /> Add students
    </Button>
  );

  return (
    <>
      <AdminHeader tab="cpGroup" actions={addButton} />
      <AdminBody>
        {error ? (
          <Notice tone="error" title="The group could not be loaded">
            {error}
          </Notice>
        ) : !rows ? (
          <>
            <Skeleton className="h-56" />
            <Skeleton className="h-96" />
          </>
        ) : rows.length === 0 ? (
          <Notice title="Nobody is in the group yet" action={addButton}>
            Add the students who are serious about CP, batch by batch. You will see what they solve each week on Codeforces and
            LeetCode. Only admins can see the group; a student sees a badge on their own profile.
          </Notice>
        ) : (
          <>
            {batches.length > 1 && (
              <Segmented
                label="Batch"
                value={batch}
                onChange={setBatch}
                options={[
                  { value: "all", label: "All batches", count: rows.length },
                  ...batches.map(([year, count]) => ({ value: String(year), label: year, count })),
                ]}
              />
            )}
            <Week rows={inBatch} />

            <div className="flex flex-wrap items-center gap-3">
              <Segmented
                label="Who to show"
                value={show}
                onChange={setShow}
                options={[
                  { value: "all", label: "Everyone", count: inBatch.length },
                  { value: "active", label: "Active", count: inBatch.length - idle },
                  { value: "inactive", label: "Need a nudge", count: idle },
                ]}
              />
              <SearchInput value={search} onChange={setSearch} label="Name, email or handle" className="sm:ml-auto" />
            </div>

            {matching.length === 0 ? (
              <Notice title="Nobody matches">Try another batch, or part of a name.</Notice>
            ) : (
              <>
                <ul className="space-y-3 lg:hidden">
                  {shown.map((r) => (
                    <StudentCard key={r.userId} row={r} />
                  ))}
                </ul>
                <StudentTable rows={shown} sort={sort} onSort={(key) => setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "name" && key !== "batch" }))} />
              </>
            )}
            {pager}
            <p className="max-w-[80ch] text-meta text-fg-muted">
              Codeforces counts different problems from regular contests, without gyms. LeetCode counts the rise in a
              student&apos;s total, and shows a dash without a handle or before tracking began. Only admins see this page.
            </p>
          </>
        )}
      </AdminBody>
      {adding && <AddStudentsSheet members={rows ?? []} batches={batches.map(([year]) => year)} onClose={() => setAdding(false)} onAdded={() => setVersion((v) => v + 1)} />}
    </>
  );
}

/** The week in one picture: a square for each student, brighter the more they solved. */
function Week({ rows }: { rows: CpGroupMemberRow[] }) {
  const total = rows.reduce((sum, r) => sum + weekOf(r), 0);
  const cf = rows.reduce((sum, r) => sum + r.cfSolved7d, 0);
  const most = Math.max(1, ...rows.map(weekOf));
  const ordered = [...rows].sort((a, b) => weekOf(b) - weekOf(a) || a.name.localeCompare(b.name));
  const idle = rows.filter(isIdle).length;
  return (
    <Spotlight className="grid gap-x-12 gap-y-6 rounded-panel border border-border bg-surface p-5 md:grid-cols-[auto_minmax(0,1fr)] md:p-7">
      <div>
        <p className="text-sm font-semibold text-fg-muted">Solved in the last 7 days</p>
        <p className="mt-1 font-heading text-6xl leading-none font-medium tracking-[-0.04em]">
          <CountUp value={total} />
        </p>
        <p className="mt-3 text-meta text-fg-muted tabular-nums">
          {cf} on Codeforces, {total - cf} on LeetCode
        </p>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-fg-muted">
          {rows.length - idle} of {rows.length} active
          {idle > 0 && <span className="text-warn">, {idle} quiet for {INACTIVE_DAYS} days or more</span>}
        </p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {ordered.map((r) => {
            const solved = weekOf(r);
            return (
              <li key={r.userId}>
                <Link
                  href={hrefOf(r)}
                  prefetch={false}
                  title={`${r.name}: ${solved} this week, active ${lastActiveText(daysSinceIst(r.lastActiveOn)).toLowerCase()}`}
                  className={cn("block size-6 rounded-sm transition-transform duration-150 hover:scale-125", isIdle(r) && "border border-warn/70")}
                  style={isIdle(r) ? undefined : { background: `color-mix(in srgb, var(--primary) ${Math.round(18 + (solved / most) * 82)}%, var(--surface-3))` }}
                >
                  <span className="sr-only">{r.name}, {solved} solved</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-fg-subtle">A square is a student. The brighter, the more solved; an empty one has gone quiet.</p>
      </div>
    </Spotlight>
  );
}

function StudentTable({ rows, sort, onSort }: { rows: CpGroupMemberRow[]; sort: { key: SortKey; desc: boolean }; onSort: (key: SortKey) => void }) {
  const router = useRouter();
  const head = (key: SortKey, label: ReactNode, right = false) => (
    <button
      type="button"
      onClick={() => onSort(key)}
      className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground", right && "flex-row-reverse", sort.key === key && "text-foreground")}
    >
      {label}
      {sort.key === key && (sort.desc ? <ArrowDown className="size-3" aria-hidden /> : <ArrowUp className="size-3" aria-hidden />)}
    </button>
  );
  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.desc ? ("descending" as const) : ("ascending" as const)) : undefined);
  const counts: { key: SortKey; label: string }[] = [
    { key: "cf7", label: "7 days" },
    { key: "cf30", label: "30 days" },
    { key: "cfAll", label: "All" },
    { key: "lc7", label: "7 days" },
    { key: "lc30", label: "30 days" },
    { key: "lcAll", label: "All" },
  ];
  return (
    <div className="hidden overflow-x-auto rounded-panel border border-border bg-surface lg:block">
      <table className="w-full min-w-[60rem] text-sm">
        <thead className="text-meta text-fg-muted">
          <tr>
            <th rowSpan={2} aria-sort={ariaSort("name")} className="px-4 text-left font-semibold">{head("name", "Student")}</th>
            <th rowSpan={2} aria-sort={ariaSort("batch")} className="px-2 text-left font-semibold">{head("batch", "Batch")}</th>
            <th colSpan={3} className="border-l border-hairline px-2 pt-2.5 text-center font-semibold text-primary">Codeforces</th>
            <th colSpan={3} className="border-l border-hairline px-2 pt-2.5 text-center font-semibold text-medal">LeetCode</th>
            <th rowSpan={2} aria-sort={ariaSort("rating")} className="border-l border-hairline px-3 text-left font-semibold">{head("rating", "Rating, 30 days")}</th>
            <th rowSpan={2} aria-sort={ariaSort("contests")} className="px-2 text-right font-semibold">{head("contests", "Contests", true)}</th>
            <th rowSpan={2} aria-sort={ariaSort("lastActive")} className="px-4 text-left font-semibold">{head("lastActive", "Last active")}</th>
          </tr>
          <tr>
            {counts.map(({ key, label }, i) => (
              <th key={key} aria-sort={ariaSort(key)} className={cn("px-2 pt-1 pb-2.5 text-right font-medium", i % 3 === 0 && "border-l border-hairline")}>
                {head(key, label, true)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const days = daysSinceIst(r.lastActiveOn);
            return (
              <tr key={r.userId} onClick={() => router.push(hrefOf(r))} className="cursor-pointer border-t border-hairline transition-colors hover:bg-surface-2">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <Avatar src={r.avatarUrl} name={r.name} size={32} />
                    <div className="min-w-0">
                      <Link href={hrefOf(r)} prefetch={false} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline">
                        <span className="truncate">{r.name}</span>
                        {r.hasNotes && <NotebookPen className="size-3.5 shrink-0 text-fg-muted" aria-label="Has notes" />}
                      </Link>
                      <p className="truncate text-meta text-fg-muted">{r.codeforcesHandle ?? "No Codeforces"}</p>
                    </div>
                  </div>
                </td>
                <td className="px-2 tabular-nums">{r.batchYear}</td>
                {counts.map(({ key }, i) => (
                  <td key={key} className={cn("px-2 text-right tabular-nums", i % 3 === 0 ? "border-l border-hairline font-bold" : i % 3 === 2 && "text-fg-muted")}>
                    {SORT_VALUE[key](r) ?? <span className="text-fg-subtle">-</span>}
                  </td>
                ))}
                <td className="border-l border-hairline px-3 text-meta whitespace-nowrap tabular-nums">
                  <Rating site="CF" rating={r.cfRating} change={r.cfRatingChange30d} color={rankColor(ratingToRank(r.cfRating))} />
                  <Rating site="LC" rating={r.lcRating} change={r.lcRatingChange30d} />
                </td>
                <td className="px-2 text-right tabular-nums">{r.contests30d}</td>
                <td className="px-4">
                  <Pill tone={needsNudge(days) ? "warn" : "ok"}>{lastActiveText(days)}</Pill>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Rating({ site, rating, change, color }: { site: string; rating: number | null; change: number | null; color?: string }) {
  if (rating == null) return null;
  return (
    <p>
      <span className="text-fg-muted">{site} </span>
      <span className="font-semibold" style={{ color }}>
        {rating}
      </span>
      {!!change && <span className={cn("ml-1.5", change > 0 ? "text-ok" : "text-bad")}>{signed(change)}</span>}
    </p>
  );
}

/** A student on a phone: the same numbers as a table row, stacked. */
function StudentCard({ row: r }: { row: CpGroupMemberRow }) {
  const days = daysSinceIst(r.lastActiveOn);
  const site = (name: string, color: string, week: SortKey, month: SortKey, all: SortKey) => (
    <p className="text-meta text-fg-muted tabular-nums">
      <span className={cn("block font-semibold", color)}>{name}</span>
      <span className="font-heading text-2xl font-medium text-foreground">{SORT_VALUE[week](r) ?? "-"}</span> this week
      <span className="block">
        {SORT_VALUE[month](r) ?? "-"} in 30 days, {SORT_VALUE[all](r) ?? "-"} in all
      </span>
    </p>
  );
  return (
    <li>
      <Link href={hrefOf(r)} prefetch={false} className="block rounded-panel border border-border bg-surface p-4">
        <div className="flex items-center gap-3">
          <Avatar src={r.avatarUrl} name={r.name} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{r.name}</p>
            <p className="text-meta text-fg-muted">Batch {r.batchYear}</p>
          </div>
          <Pill tone={needsNudge(days) ? "warn" : "ok"}>{lastActiveText(days)}</Pill>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4">
          {site("Codeforces", "text-primary", "cf7", "cf30", "cfAll")}
          {site("LeetCode", "text-medal", "lc7", "lc30", "lcAll")}
        </div>
      </Link>
    </li>
  );
}
