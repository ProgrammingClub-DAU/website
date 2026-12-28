"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { AdminBody, Panel, useConfirm } from "@/components/admin/ui";
import { CountUp } from "@/components/effects/count-up";
import { CF_COLOR, ChartLegend, ChartTip, DailySolvesChart, LC_COLOR } from "@/components/site/daily-solves-chart";
import { PageHeader } from "@/components/site/primitives";
import { RecentSolvesList } from "@/components/site/recent-solves-list";
import { TopicStrengthChart } from "@/components/site/topic-strength-chart";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { toast } from "@/components/ui/toast";
import { adminHref } from "@/lib/admin-sections";
import { apiErrorMessage } from "@/lib/api-error";
import { rankColor, ratingToRank } from "@/lib/cf-ranks";
import { daysSinceIst, lastActiveText, needsNudge, signed } from "@/lib/cp-group";
import { cpGroupService } from "@/lib/services/cp-group";
import { statsService } from "@/lib/services/stats";
import { cn, formatServerTimestamp, serverDate, timeAgo } from "@/lib/utils";
import type { CpGroupMemberDetail, TopicStrengthResponse } from "@/types/api";

const BACK = { href: adminHref("cpGroup"), label: "CP Practice" };

/** One student of the practice group: activity, ratings, topics, and the admins' notes. */
export default function CpPracticeStudentPage() {
  const userId = Number(useParams<{ id: string }>().id);
  const [detail, setDetail] = useState<CpGroupMemberDetail | null>(null);
  const [topics, setTopics] = useState<TopicStrengthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    cpGroupService
      .detail(userId)
      .then((d) => !ignore && setDetail(d))
      .catch((err) => !ignore && setError(apiErrorMessage(err, "They may have been removed from the group.")));
    return () => {
      ignore = true;
    };
  }, [userId, version]);
  useEffect(() => {
    let ignore = false;
    statsService
      .getTopics(userId)
      .then((t) => !ignore && setTopics(t))
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, [userId]);

  if (detail) return <Student detail={detail} topics={topics} onChanged={() => setVersion((v) => v + 1)} />;
  return (
    <>
      <PageHeader algorithm="bfs" title="Student" back={BACK} className="md:pt-8 md:pb-10" />
      <AdminBody>
        {error ? (
          <Notice tone="error" title="This student could not be loaded">
            {error}
          </Notice>
        ) : (
          <>
            <Skeleton className="h-32" />
            <Skeleton className="h-72" />
          </>
        )}
      </AdminBody>
    </>
  );
}

function Student({ detail, topics, onChanged }: { detail: CpGroupMemberDetail; topics: TopicStrengthResponse | null; onChanged: () => void }) {
  const router = useRouter();
  const s = detail.summary;
  const days = daysSinceIst(s.lastActiveOn);
  const [confirm, confirmDialog] = useConfirm();

  const remove = () =>
    confirm({
      title: `Remove ${s.name} from the group?`,
      description: "Your notes about them are deleted. Their account and solves are not touched.",
      confirmLabel: "Remove",
      failure: "Could not remove them.",
      run: async () => {
        await cpGroupService.remove(s.userId);
        toast.success(`${s.name} is no longer in the group.`);
        router.push(BACK.href);
      },
    });

  const ratings = useMemo(
    () =>
      detail.contests
        .filter((c) => c.rated && c.newRating != null)
        .map((c) => ({
          t: serverDate(c.startedAt).getTime(),
          name: c.contestName,
          cf: c.platform === "CODEFORCES" ? c.newRating : undefined,
          lc: c.platform === "LEETCODE" ? c.newRating : undefined,
        }))
        .sort((a, b) => a.t - b.t),
    [detail.contests]
  );

  return (
    <>
      <PageHeader
        algorithm="bfs"
        back={BACK}
        title={s.name}
        description={
          <>
            {s.email}. In the group since {formatServerTimestamp(s.addedAt, { day: "numeric", month: "long", year: "numeric" })}
            {detail.addedBy && `, added by ${detail.addedBy}`}.
          </>
        }
        actions={
          <Button variant="destructive" onClick={remove}>
            <Trash2 aria-hidden /> Remove from group
          </Button>
        }
        className="md:pt-8 md:pb-10"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Avatar src={s.avatarUrl} name={s.name} size={40} />
          <Pill tone={needsNudge(days) ? "warn" : "ok"}>Active {lastActiveText(days).toLowerCase()}</Pill>
          {s.codeforcesHandle && <Outside href={`https://codeforces.com/profile/${s.codeforcesHandle}`}>{s.codeforcesHandle} on Codeforces</Outside>}
          {s.leetcodeHandle && <Outside href={`https://leetcode.com/u/${s.leetcodeHandle}`}>{s.leetcodeHandle} on LeetCode</Outside>}
          <Button asChild variant="outline" size="xs">
            <Link href={`/profile/${s.userId}`}>Club profile</Link>
          </Button>
        </div>
      </PageHeader>

      <AdminBody>
        <section className="grid gap-px overflow-hidden rounded-panel border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
          <Solved site="Codeforces" color="text-primary" week={s.codeforcesHandle ? s.cfSolved7d : null} month={s.cfSolved30d} all={s.cfSolvedAll} />
          <Solved site="LeetCode" color="text-medal" week={s.lcSolved7d} month={s.lcSolved30d} all={s.lcSolvedAll} />
          <Rating site="Codeforces" rating={s.cfRating} change={s.cfRatingChange30d} color={rankColor(ratingToRank(s.cfRating))} />
          <Rating site="LeetCode" rating={s.lcRating} change={s.lcRatingChange30d} />
        </section>

        <Panel title="Problems solved, last 30 days" action={<ChartLegend />}>
          <DailySolvesChart daily={detail.daily} />
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Rating" action={<ChartLegend />}>
            {ratings.length === 0 ? (
              <p className="text-sm text-fg-muted">No rated contests yet.</p>
            ) : (
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={ratings} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--hairline)" />
                    <XAxis
                      dataKey="t"
                      type="number"
                      scale="time"
                      domain={["dataMin", "dataMax"]}
                      tickFormatter={(t: number) => new Date(t).toLocaleDateString("en-IN", { month: "short", year: "2-digit" })}
                      tick={{ fill: "var(--fg-muted)", fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis domain={["auto", "auto"]} tick={{ fill: "var(--fg-muted)", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const p = payload[0].payload as (typeof ratings)[number];
                        return (
                          <ChartTip title={p.name}>
                            <p>{new Date(p.t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
                            <p>
                              {p.cf != null ? "Codeforces" : "LeetCode"} {p.cf ?? p.lc}
                            </p>
                          </ChartTip>
                        );
                      }}
                    />
                    <Line dataKey="cf" stroke={CF_COLOR} strokeWidth={2} dot={{ r: 3, fill: CF_COLOR, strokeWidth: 0 }} connectNulls />
                    <Line dataKey="lc" stroke={LC_COLOR} strokeWidth={2} dot={{ r: 3, fill: LC_COLOR, strokeWidth: 0 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
          <Notes detail={detail} onSaved={onChanged} />
        </div>

        {topics && topics.reason == null && (
          <Panel>
            <TopicStrengthChart data={topics} viewer="admin" />
          </Panel>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Latest Codeforces solves">
            <RecentSolvesList solves={detail.recentSolves} />
          </Panel>
          <Panel title="Latest contests" description={`${s.contests30d} in the last 30 days.`}>
            {detail.contests.length === 0 ? (
              <p className="text-sm text-fg-muted">None on record yet.</p>
            ) : (
              <ul className="border-t border-hairline">
                {detail.contests.slice(0, 12).map((c) => {
                  const change = c.rated && c.oldRating != null && c.newRating != null ? c.newRating - c.oldRating : null;
                  return (
                    <li key={`${c.platform}-${c.contestName}-${c.startedAt}`} className="flex items-center justify-between gap-3 border-b border-hairline py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{c.contestName}</p>
                        <p className="text-meta text-fg-muted">
                          {c.platform === "LEETCODE" ? "LeetCode" : "Codeforces"}, {formatServerTimestamp(c.startedAt, { day: "numeric", month: "short", year: "numeric" })}
                          {c.rank != null && `, rank ${c.rank}`}
                          {!c.rated && ", unrated"}
                        </p>
                      </div>
                      {change != null && (
                        <span className={cn("shrink-0 text-sm font-bold tabular-nums", change > 0 ? "text-ok" : change < 0 ? "text-bad" : "text-fg-muted")}>{signed(change)}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </AdminBody>
      {confirmDialog}
    </>
  );
}

function Outside({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild variant="outline" size="xs">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children} <ExternalLink className="size-3" aria-hidden />
      </a>
    </Button>
  );
}

function Solved({ site, color, week, month, all }: { site: string; color: string; week: number | null; month: number | null; all: number | null }) {
  return (
    <div className="bg-surface p-5">
      <p className={cn("text-sm font-semibold", color)}>{site}, last 7 days</p>
      <p className="mt-1.5 font-heading text-4xl leading-none font-medium tracking-[-0.03em]">{week == null ? "-" : <CountUp value={week} />}</p>
      <p className="mt-2.5 text-meta text-fg-muted tabular-nums">{week == null ? "No handle, or not tracked yet" : `${month ?? "-"} in 30 days, ${all ?? "-"} in all`}</p>
    </div>
  );
}

function Rating({ site, rating, change, color }: { site: string; rating: number | null; change: number | null; color?: string }) {
  return (
    <div className="bg-surface p-5">
      <p className="text-sm font-semibold text-fg-muted">{site} rating</p>
      <p className="mt-1.5 font-heading text-4xl leading-none font-medium tracking-[-0.03em]" style={{ color }}>
        {rating == null ? "-" : <CountUp value={rating} />}
      </p>
      <p className={cn("mt-2.5 text-meta tabular-nums", !change ? "text-fg-muted" : change > 0 ? "text-ok" : "text-bad")}>
        {change == null ? "No rated contest in 30 days" : `${signed(change)} in 30 days`}
      </p>
    </div>
  );
}

/** The group batch and the admins' notes, which the student never sees. */
function Notes({ detail, onSaved }: { detail: CpGroupMemberDetail; onSaved: () => void }) {
  const s = detail.summary;
  const [notes, setNotes] = useState(detail.notes ?? "");
  const [batch, setBatch] = useState(String(s.batchYear));
  const [busy, setBusy] = useState(false);
  const batchYear = Number(batch);
  const patch = {
    ...(notes.trim() !== (detail.notes ?? "") && { notes }),
    ...(batchYear !== s.batchYear && { batchYear }),
  };

  const save = async () => {
    if (!(batchYear >= 2000 && batchYear <= 2100)) {
      toast.error("Enter the batch as a year, like 2029.");
      return;
    }
    setBusy(true);
    try {
      await cpGroupService.update(s.userId, patch);
      toast.success("Saved.");
      onSaved();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not save."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Notes" description="Only admins see these." className="flex flex-col">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        className="flex flex-1 flex-col gap-3"
      >
        <Textarea
          aria-label={`Notes about ${s.name}`}
          maxLength={5000}
          placeholder="Strong in greedy, weak in DP. Aiming for Specialist by March."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="min-h-36 flex-1"
        />
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-meta text-fg-muted">
            Group batch
            <Input inputMode="numeric" value={batch} onChange={(e) => setBatch(e.target.value.replace(/\D/g, "").slice(0, 4))} className="h-9 w-20" />
          </label>
          <p className="text-meta text-fg-muted">
            {detail.notesUpdatedAt && `Edited ${timeAgo(detail.notesUpdatedAt)}${detail.notesUpdatedBy ? ` by ${detail.notesUpdatedBy}` : ""}`}
          </p>
          <Button type="submit" size="sm" disabled={busy || Object.keys(patch).length === 0} className="ml-auto">
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
