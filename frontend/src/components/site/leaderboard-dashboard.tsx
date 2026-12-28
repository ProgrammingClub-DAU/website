"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowRightLeft, Search } from "lucide-react";

import { MyProfileSetupNotice } from "@/components/site/profile-setup-notice";
import { Podium } from "@/components/site/leaderboard/podium";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { ListLink } from "@/components/ui/list-link";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { bannerArt } from "@/lib/banner-art";
import { getActiveBannerForMember, type BannerConfig } from "@/lib/banner-config";
import { CF_RANKS, rankColor, ratingToRank } from "@/lib/cf-ranks";
import { lcRankName } from "@/lib/lc-ranks";
import { leaderboardService } from "@/lib/services/leaderboard";
import { statsService } from "@/lib/services/stats";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import type {
  LeaderboardEntry,
  LeaderboardFilter,
  LeaderboardPlatform,
  StatsLeaderboardResponse,
  StatsMetric,
  StatsPeriod,
  StatsPlatform,
} from "@/types/api";

type Metric = "RATING" | StatsMetric;

const METRICS: { value: Metric; label: string; about: string }[] = [
  { value: "RATING", label: "Rating", about: "" },
  { value: "SOLVED", label: "Problems solved", about: "Different problems solved." },
  { value: "CONTESTS", label: "Contests", about: "Contests taken part in." },
  {
    value: "AVG_PROBLEM_RATING",
    label: "Problem difficulty",
    about: "Average rating of Codeforces problems solved. Needs at least 10.",
  },
  { value: "ATTENDANCE", label: "Attendance", about: "Club events attended." },
  {
    value: "OVERALL_SCORE",
    label: "Overall",
    about: "Rating, problems solved and contests combined into one score, worked out daily.",
  },
];

const RATING_PLATFORMS = [
  { value: "CODEFORCES", label: "Codeforces" },
  { value: "LEETCODE", label: "LeetCode" },
] as const;

const STATS_PLATFORMS = [
  { value: "OVERALL", label: "Both" },
  { value: "CODEFORCES", label: "Codeforces" },
  { value: "LEETCODE", label: "LeetCode" },
] as const;

const PERIODS: { value: StatsPeriod; label: string }[] = [
  { value: "WEEK", label: "Week" },
  { value: "MONTH", label: "Month" },
  { value: "YEAR", label: "Year" },
  { value: "ALL_TIME", label: "All time" },
];

const FILTERS: { value: LeaderboardFilter; label: string }[] = [
  { value: "ALL", label: "Everyone" },
  { value: "CORE", label: "Core team" },
  { value: "BATCH_REP", label: "Batch representatives" },
  { value: "STUDENTS", label: "Students" },
];

const UNITS: Record<StatsMetric, string> = {
  SOLVED: "solved",
  CONTESTS: "contests",
  AVG_PROBLEM_RATING: "average",
  ATTENDANCE: "events",
  OVERALL_SCORE: "points",
};

/** Rows shown before "Show more". */
const FIRST_ROWS = 25;
const PAGE_STEP = 50;
/** Stats boards are fetched whole, so nobody past a page limit goes missing. */
const STATS_FETCH_SIZE = 2000;

/** One line of any board. */
interface Row {
  id: number;
  rank: number;
  name: string;
  avatarUrl: string | null;
  handle: string | null;
  /** Also matched by the search. */
  otherHandle: string | null;
  value: string;
  valueColor?: string;
  detail: string | null;
  history: number[];
  change: number | null;
  /** The banner they have on. */
  banner?: BannerConfig;
  /** Unrated, or nothing in this period. */
  isEmpty: boolean;
}

function ratingRow(entry: LeaderboardEntry, platform: LeaderboardPlatform): Row {
  const rated = entry.rating != null && entry.rating > 0;
  const isCf = platform === "CODEFORCES";
  return {
    id: entry.id,
    rank: entry.rank,
    name: entry.name,
    avatarUrl: entry.avatarUrl,
    handle: entry.codeforcesHandle,
    otherHandle: null,
    value: rated ? String(entry.rating) : "Unrated",
    valueColor: rated && isCf ? rankColor(ratingToRank(entry.rating)) : undefined,
    detail: rated ? (isCf ? entry.tier : lcRankName(entry.rating)) : null,
    history: entry.contestHistory ?? [],
    change: entry.ratingChange ?? null,
    banner: rated ? getActiveBannerForMember(entry.rank, entry.equippedBannerId, platform, entry.rating) : undefined,
    isEmpty: !rated,
  };
}

function statsRows(response: StatsLeaderboardResponse, metric: StatsMetric): Row[] {
  return (response.content ?? response.entries ?? []).map((entry) => ({
    id: entry.userId,
    rank: entry.rank,
    name: entry.name,
    avatarUrl: entry.avatarUrl,
    handle: entry.codeforcesHandle,
    otherHandle: entry.leetcodeHandle,
    value: entry.value == null ? "–" : entry.value.toLocaleString("en-IN"),
    detail:
      metric === "AVG_PROBLEM_RATING" && entry.basis != null ? `over ${entry.basis} problems` : UNITS[metric],
    history: [],
    change: null,
    isEmpty: !entry.value,
  }));
}

function oneOf<T extends string>(value: string | null, allowed: readonly { value: T }[], fallback: T): T {
  return allowed.some((option) => option.value === value) ? (value as T) : fallback;
}

export default function LeaderboardDashboard({ initialEntries = [] }: { initialEntries?: LeaderboardEntry[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const currentUserId = useAuthStore((s) => s.user?.id);

  // The address holds the board being looked at, so it can be shared and the
  // back button works. Anything unknown in it falls back to the default.
  const metric = oneOf(params.get("metric"), METRICS, "RATING");
  const ratingPlatform = oneOf(params.get("platform"), RATING_PLATFORMS, "CODEFORCES");
  const statsPlatform = metric === "AVG_PROBLEM_RATING" ? "CODEFORCES" : oneOf(params.get("platform"), STATS_PLATFORMS, "OVERALL");
  const asked = oneOf(params.get("period"), PERIODS, "ALL_TIME");
  // Attendance has no weekly board; overall is all-time only.
  const period = metric === "OVERALL_SCORE" ? "ALL_TIME" : metric === "ATTENDANCE" && asked === "WEEK" ? "MONTH" : asked;
  const filter = oneOf(params.get("filter"), FILTERS, "ALL");

  const setParam = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      const query = next.toString();
      router.replace(`/leaderboard${query ? `?${query}` : ""}`, { scroll: false });
    },
    [params, router]
  );

  const isDefaultBoard = metric === "RATING" && ratingPlatform === "CODEFORCES" && filter === "ALL";
  const boardKey = [metric, metric === "RATING" ? ratingPlatform : `${statsPlatform}/${period}`, filter].join("/");

  // Each board is kept once read, so going back to one is instant.
  const [boards, setBoards] = useState<Record<string, Row[]>>(
    (): Record<string, Row[]> =>
      initialEntries.length > 0 ? { "RATING/CODEFORCES/ALL": initialEntries.map((e) => ratingRow(e, "CODEFORCES")) } : {}
  );
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim().toLowerCase());
  const [shown, setShown] = useState({ key: boardKey, count: FIRST_ROWS });
  const count = shown.key === boardKey ? shown.count : FIRST_ROWS;

  const rows = boards[boardKey];
  const failed = failedKey === boardKey;

  useEffect(() => {
    if (rows || failed) return;
    let ignore = false;
    const load =
      metric === "RATING"
        ? leaderboardService
            .getLeaderboard(ratingPlatform, filter)
            .then((entries) => entries.map((e) => ratingRow(e, ratingPlatform)))
        : statsService
            .getLeaderboard({ metric, platform: statsPlatform as StatsPlatform, period, filter, page: 0, size: STATS_FETCH_SIZE })
            .then((response) => statsRows(response, metric));
    load
      .then((loaded) => !ignore && setBoards((prev) => ({ ...prev, [boardKey]: loaded })))
      .catch((err) => {
        console.error("Failed to load the leaderboard:", err);
        if (!ignore) setFailedKey(boardKey);
      });
    return () => {
      ignore = true;
    };
  }, [rows, failed, boardKey, metric, ratingPlatform, statsPlatform, period, filter]);

  const matching = useMemo(() => {
    if (!rows || !query) return rows ?? [];
    return rows.filter((r) => [r.name, r.handle, r.otherHandle].some((text) => text?.toLowerCase().includes(query)));
  }, [rows, query]);

  // The top three stand on the podium. While searching, everyone is in the list.
  const onPodium = query || !rows || rows.length < 4 || rows.slice(0, 3).some((r) => r.isEmpty) ? [] : rows.slice(0, 3);
  const listed = matching.slice(onPodium.length);
  const visible = listed.slice(0, count);
  const mine = rows?.find((r) => r.id === currentUserId);
  // Pinned on top when the member's own row is not already on screen.
  const pinned = mine && !query && !onPodium.includes(mine) && !visible.slice(0, 10).includes(mine) ? mine : null;
  const showTrend = metric === "RATING";

  return (
    <div className="space-y-5">
      <MyProfileSetupNotice />

      <div className="space-y-3">
        <div role="group" aria-label="Rank by" className="no-scrollbar flex gap-6 overflow-x-auto border-b border-hairline">
          {METRICS.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={m.value === metric}
              onClick={() => setParam({ metric: m.value === "RATING" ? null : m.value, platform: null })}
              className={cn(
                "-mb-px border-b-2 pt-1 pb-3 text-body font-semibold whitespace-nowrap transition-colors focus-visible:-outline-offset-2",
                m.value === metric ? "border-primary text-foreground" : "border-transparent text-fg-muted hover:text-foreground"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        {metric !== "RATING" && <p className="text-sm text-fg-muted">{METRICS.find((m) => m.value === metric)?.about}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {metric === "RATING" && (
          <Segmented
            label="Platform"
            options={RATING_PLATFORMS}
            value={ratingPlatform}
            onChange={(p) => setParam({ platform: p === "CODEFORCES" ? null : p })}
          />
        )}
        {(metric === "SOLVED" || metric === "CONTESTS") && (
          <Segmented
            label="Platform"
            options={STATS_PLATFORMS}
            value={statsPlatform}
            onChange={(p) => setParam({ platform: p === "OVERALL" ? null : p })}
          />
        )}
        {metric !== "RATING" && metric !== "OVERALL_SCORE" && (
          <Segmented
            label="Period"
            options={metric === "ATTENDANCE" ? PERIODS.filter((p) => p.value !== "WEEK") : PERIODS}
            value={period}
            onChange={(p) => setParam({ period: p === "ALL_TIME" ? null : p })}
          />
        )}
        <Select
          aria-label="Show"
          value={filter}
          onChange={(e) => setParam({ filter: e.target.value === "ALL" ? null : e.target.value })}
          className="h-9 w-auto"
        >
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </Select>
        <div className="relative w-full sm:ml-auto sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted" aria-hidden />
          <Input
            type="search"
            aria-label="Find a member"
            placeholder="Find a name or handle"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-9"
          />
        </div>
      </div>

      {failed ? (
        <Notice
          tone="error"
          title="Could not load this board"
          action={<Button onClick={() => setFailedKey(null)}>Try again</Button>}
        >
          The server may be waking up, which takes a few seconds.
        </Notice>
      ) : !rows ? (
        <div role="status" className="space-y-1.5">
          <span className="sr-only">Loading the board</span>
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : matching.length === 0 ? (
        <Notice
          title={query ? `Nobody matches “${search.trim()}”` : "Nobody is on this board yet"}
          action={query ? <Button variant="outline" onClick={() => setSearch("")}>Clear the search</Button> : undefined}
        >
          {query ? "Try part of a name, or a Codeforces handle." : "Try a longer period, or another platform."}
        </Notice>
      ) : (
        <>
          {onPodium.length > 0 && <Podium key={boardKey} places={onPodium} unit={METRICS.find((m) => m.value === metric)?.label ?? ""} />}
          {isDefaultBoard && !query && <RankSpread rows={rows} />}
          <div className="overflow-hidden rounded-panel border border-hairline bg-surface">
            <table className="w-full text-left">
              <thead className="border-b border-hairline text-meta text-fg-muted">
                <tr>
                  <th scope="col" className="w-14 py-2.5 pl-3 text-center font-medium sm:w-20 sm:pl-4">
                    Rank
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-medium">
                    Member
                  </th>
                  {showTrend && (
                    <th scope="col" className="hidden w-48 px-2 py-2.5 font-medium md:table-cell">
                      Last 10 contests
                    </th>
                  )}
                  <th scope="col" className="w-32 py-2.5 pr-4 pl-2 text-right font-medium">
                    {metric === "RATING" ? "Rating" : METRICS.find((m) => m.value === metric)?.label}
                  </th>
                  {currentUserId != null && (
                    <th scope="col" className="hidden w-14 sm:table-cell">
                      <span className="sr-only">Compare</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {pinned && <RankRow row={pinned} currentUserId={currentUserId} showTrend={showTrend} pinned />}
                {visible.map((row) => (
                  <RankRow key={row.id} row={row} currentUserId={currentUserId} showTrend={showTrend} />
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-fg-muted tabular-nums">
              Showing {onPodium.length + visible.length} of {matching.length}
            </p>
            {listed.length > visible.length && (
              <Button variant="outline" onClick={() => setShown({ key: boardKey, count: count + PAGE_STEP })}>
                Show {Math.min(PAGE_STEP, listed.length - visible.length)} more
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function RankRow({
  row,
  currentUserId,
  showTrend,
  pinned = false,
}: {
  row: Row;
  currentUserId: number | undefined;
  showTrend: boolean;
  pinned?: boolean;
}) {
  const isMe = row.id === currentUserId;
  const isTop = row.rank <= 3 && !row.isEmpty;
  const art = row.banner && bannerArt(row.banner);
  return (
    <tr
      className={cn("group relative transition-colors", art && "banner-row", isMe ? "bg-primary/12" : "hover:bg-surface-2", row.isEmpty && !isMe && "text-fg-muted")}
      style={art ? ({ "--accent": row.banner?.colors.accent, "--art": art } as CSSProperties) : undefined}
    >
      <td className="relative py-2.5 pl-3 text-center tabular-nums sm:pl-4">
        <span className={isTop ? "font-heading text-2xl font-medium" : "text-body font-medium text-fg-muted"}>{row.rank}</span>
      </td>
      <td className="max-w-0 px-2 py-2.5">
        <div className="flex items-center gap-3">
          <Avatar src={row.avatarUrl} name={row.name} size={isTop ? 44 : 36} />
          <div className="min-w-0">
            <ListLink
              href={`/profile/${row.id}`}
              className="block truncate text-body font-semibold after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4 focus-visible:-outline-offset-2"
            >
              {row.name}
              {isMe && <span className="ml-2 text-meta font-semibold text-primary">{pinned ? "Your place" : "You"}</span>}
            </ListLink>
            {row.handle && <p className="truncate text-meta text-fg-muted">{row.handle}</p>}
          </div>
        </div>
      </td>
      {showTrend && (
        <td className="hidden px-2 py-2.5 md:table-cell">
          <Trend history={row.history} change={row.change} />
        </td>
      )}
      <td className="py-2.5 pr-4 pl-2 text-right">
        <span
          className={cn("block tabular-nums", row.isEmpty ? "text-sm" : "text-lead leading-tight font-bold")}
          style={{ color: row.valueColor }}
        >
          {row.value}
        </span>
        {row.detail && !row.isEmpty && <span className="block text-xs text-fg-muted">{row.detail}</span>}
      </td>
      {currentUserId != null && (
        <td className="hidden pr-3 sm:table-cell">
          {!isMe && (
            <Button asChild variant="ghost" size="icon-xs" className="relative z-10">
              <ListLink href={`/compare?a=${currentUserId}&b=${row.id}`} aria-label={`Compare yourself with ${row.name}`} title="Compare with me">
                <ArrowRightLeft aria-hidden />
              </ListLink>
            </Button>
          )}
        </td>
      )}
    </tr>
  );
}

/** The member's recent contests as a line, and what the latest one did to their rating. */
function Trend({ history, change }: { history: number[]; change: number | null }) {
  if (history.length < 2) return null;
  const low = Math.min(...history);
  const span = Math.max(Math.max(...history) - low, 1);
  const points = history.map((r, i) => `${(i / (history.length - 1)) * 88 + 1},${22 - ((r - low) / span) * 20}`).join(" ");
  return (
    <div className="flex items-center gap-3">
      <svg width="90" height="24" aria-hidden>
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className="text-fg-subtle" />
      </svg>
      {change != null && (
        <span className={cn("text-meta font-semibold tabular-nums", change > 0 ? "text-ok" : change < 0 ? "text-bad" : "text-fg-muted")}>
          {change > 0 ? `+${change}` : change}
          <span className="sr-only"> in the latest contest</span>
        </span>
      )}
    </div>
  );
}

/** How the club is spread over the Codeforces ranks. */
function RankSpread({ rows }: { rows: Row[] }) {
  const rated = rows.filter((r) => !r.isEmpty);
  if (rated.length === 0) return null;
  const spread = CF_RANKS.map((rank) => ({
    ...rank,
    count: rated.filter((r) => ratingToRank(Number(r.value)) === rank.key).length,
  })).filter((r) => r.count > 0);
  return (
    <div className="space-y-2.5">
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {spread.map((r) => (
          <span key={r.key} style={{ background: r.color, flexGrow: r.count }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-meta text-fg-muted">
        {spread.map((r) => (
          <li key={r.key} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full" style={{ background: r.color }} />
            {r.name} <span className="font-semibold text-foreground tabular-nums">{r.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
