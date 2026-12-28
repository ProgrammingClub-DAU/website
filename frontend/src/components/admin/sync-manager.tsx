"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Play, RefreshCw } from "lucide-react";

import { SyncLights } from "@/components/admin/sync-lights";
import { AdminBody, AdminHeader, Panel } from "@/components/admin/ui";
import { SpotlightList } from "@/components/effects/spotlight";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { syncService } from "@/lib/services/sync";
import { runStatus, SYNC_JOBS, SYNC_STATUS, syncJobLabel, type RunStatus } from "@/lib/sync-jobs";
import { cn, formatServerTimestamp, timeAgo } from "@/lib/utils";
import { isSyncProblem, useAdminAttention } from "@/store/admin-attention";
import type { SyncJobType, SyncRunRecord } from "@/types/api";

/** How often to look again while a job runs. */
const POLL_MS = 5000;

export function SyncManager() {
  const { health, loadHealth } = useAdminAttention();
  const [runs, setRuns] = useState<SyncRunRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState<SyncJobType | null>(null);

  const load = useCallback(async () => {
    try {
      const [, recent] = await Promise.all([loadHealth(), syncService.getRuns(undefined, 25)]);
      setRuns(recent);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Reload the page to try again."));
    }
  }, [loadHealth]);
  useEffect(() => {
    void load();
  }, [load]);

  const running = health?.filter((h) => h.running).length ?? 0;
  useEffect(() => {
    if (running === 0) return;
    const timer = window.setInterval(load, POLL_MS);
    return () => window.clearInterval(timer);
  }, [running, load]);

  const start = async (job: SyncJobType) => {
    setStarting(job);
    try {
      await syncService.trigger(job);
      toast.success(`${syncJobLabel(job)} started. This page follows it.`);
      await load();
    } catch (err) {
      toast.error(apiErrorMessage(err, `Could not start ${syncJobLabel(job)}.`));
    } finally {
      setStarting(null);
    }
  };

  const problems = health?.filter(isSyncProblem).length ?? 0;

  return (
    <>
      <AdminHeader
        tab="sync"
        actions={
          <Button
            variant="outline"
            disabled={refreshing}
            onClick={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          >
            <RefreshCw className={cn(refreshing && "animate-spin")} aria-hidden /> Refresh
          </Button>
        }
      />
      <AdminBody>
        {error && (
          <Notice tone="error" title="The sync status could not be loaded">
            {error}
          </Notice>
        )}
        {!health ? (
          !error && <Skeleton className="h-96" />
        ) : (
          <>
            <Panel>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <p className="font-heading text-xl font-medium">
                  {running > 0 ? `${running} running now` : problems > 0 ? `${problems} of ${health.length} need a look` : "All jobs are healthy"}
                </p>
                <p className="text-meta text-fg-muted">{running > 0 ? "This page refreshes every few seconds." : "Times are in IST."}</p>
              </div>
              <SyncLights health={health} className="mt-4" />
            </Panel>

            <SpotlightList className="divide-y divide-hairline rounded-panel border border-border bg-surface/92">
              {SYNC_JOBS.map(({ job, label, description }) => {
                const h = health.find((x) => x.job === job);
                const status = SYNC_STATUS[h?.status ?? "NEVER_RUN"];
                const isRunning = h?.status === "RUNNING";
                return (
                  <li key={job} className="relative grid gap-x-6 gap-y-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_11rem_8.5rem] md:items-center md:px-5">
                    {isRunning && <span aria-hidden className="sync-running absolute inset-x-0 bottom-0 h-0.5" />}
                    <div className="min-w-0">
                      <h2 className="flex flex-wrap items-center gap-2.5 text-sm font-semibold">
                        {label} <Pill tone={status.tone}>{status.label}</Pill>
                      </h2>
                      <p className="mt-0.5 text-meta text-fg-muted">{description}</p>
                      {h?.errorSample && h.status !== "HEALTHY" && <p className="mt-1.5 line-clamp-2 text-meta break-words text-bad">{h.errorSample}</p>}
                    </div>
                    <div className="text-meta text-fg-muted tabular-nums">
                      {h?.startedAt ? (
                        <>
                          <p title={formatServerTimestamp(h.startedAt)}>
                            <span className="text-foreground">{timeAgo(h.startedAt)}</span>
                            {isSyncProblem(h) && timeAgo(h.lastSuccessfulRun) !== timeAgo(h.startedAt) && `, last good ${timeAgo(h.lastSuccessfulRun)}`}
                          </p>
                          <Counts ok={h.membersOk} failed={h.membersFailed} />
                        </>
                      ) : (
                        "Never run"
                      )}
                    </div>
                    <Button variant="outline" size="sm" disabled={starting !== null || isRunning} onClick={() => start(job)} aria-label={`Run ${label} now`} className="md:justify-self-end">
                      {isRunning || starting === job ? <RefreshCw className="animate-spin" aria-hidden /> : <Play aria-hidden />}
                      {isRunning ? "Running" : starting === job ? "Starting…" : "Run now"}
                    </Button>
                  </li>
                );
              })}
            </SpotlightList>

            <Panel title="Recent runs">
              {!runs ? (
                <Skeleton className="h-40" />
              ) : runs.length === 0 ? (
                <p className="text-sm text-fg-muted">Nothing has run yet.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {runs.map((run) => (
                    <Run key={run.id} run={run} />
                  ))}
                </ul>
              )}
            </Panel>
          </>
        )}
      </AdminBody>
    </>
  );
}

function Counts({ ok, failed }: { ok: number; failed: number }) {
  return (
    <span>
      {ok} read
      {failed > 0 && <span className="text-bad">, {failed} failed</span>}
    </span>
  );
}

function Run({ run }: { run: SyncRunRecord }) {
  const status: RunStatus = runStatus(run);
  const row = (
    <>
      <span className="min-w-0 flex-1 basis-44 truncate font-medium">{syncJobLabel(run.job)}</span>
      <span className="w-40 text-fg-muted max-sm:w-auto">{formatServerTimestamp(run.startedAt)}</span>
      <span className="w-36 text-fg-muted max-sm:w-auto">
        <Counts ok={run.membersOk} failed={run.membersFailed} />
      </span>
      <Pill tone={SYNC_STATUS[status].tone}>{SYNC_STATUS[status].label}</Pill>
    </>
  );
  const rowClass = "flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm tabular-nums";
  if (!run.errorSample) return <li className={cn(rowClass, "pr-8")}>{row}</li>;
  return (
    <li>
      <details className="group">
        <summary className={cn(rowClass, "list-none pr-1 [&::-webkit-details-marker]:hidden")}>
          {row}
          <ChevronDown className="size-4 text-fg-muted transition-transform group-open:rotate-180" aria-label="What went wrong" />
        </summary>
        <p className="mb-3 rounded-control bg-bad/8 p-3 text-meta break-words whitespace-pre-wrap text-bad">{run.errorSample}</p>
      </details>
    </li>
  );
}
