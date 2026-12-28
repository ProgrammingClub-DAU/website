import type { SyncHealthStatus, SyncJobType, SyncRunRecord } from "@/types/api";
import type { Tone } from "@/components/ui/pill";
import { parseServerTimestamp } from "@/lib/utils";

/** Every background job, as an admin would name it. */
export const SYNC_JOBS: { job: SyncJobType; label: string; description: string }[] = [
  { job: "CF_RATINGS", label: "Codeforces ratings", description: "Current and highest rating, for the main leaderboard. Every 6 hours." },
  { job: "CF_SUBMISSIONS", label: "Codeforces solves", description: "New accepted solutions. Every 6 hours." },
  { job: "CF_CONTESTS", label: "Codeforces contests", description: "Rounds taken part in, ranks and rating changes. Every 6 hours." },
  { job: "LC_RATINGS", label: "LeetCode ratings", description: "Contest rating and problems solved. Every 6 hours." },
  { job: "LC_CONTESTS", label: "LeetCode contests", description: "Contest ranks and rating changes. Every 6 hours." },
  { job: "LC_TOTALS", label: "LeetCode daily totals", description: "Easy, medium and hard counts, which the weekly and monthly boards compare. Daily." },
  { job: "CF_PROBLEMSET", label: "Codeforces problems", description: "The problem list with ratings, topics and solve counts. Sundays at 03:00 IST." },
  { job: "EXTERNAL_CONTESTS", label: "Contest calendar", description: "Upcoming rounds on Codeforces, LeetCode, CodeChef and AtCoder. Counts are platforms." },
  { job: "CLUB_CONTEST", label: "Club round standings", description: "Live ranklist and upsolving for a club round, while one is on." },
];

export const syncJobLabel = (job: SyncJobType) => SYNC_JOBS.find((j) => j.job === job)?.label ?? job;

export type RunStatus = SyncHealthStatus | "INTERRUPTED";

export const SYNC_STATUS: Record<RunStatus, { label: string; tone: Tone }> = {
  RUNNING: { label: "Running", tone: "info" },
  HEALTHY: { label: "Healthy", tone: "ok" },
  DEGRADED: { label: "Partly failed", tone: "warn" },
  FAILING: { label: "Failing", tone: "bad" },
  STALE: { label: "Overdue", tone: "warn" },
  NEVER_RUN: { label: "Not run yet", tone: "neutral" },
  INTERRUPTED: { label: "Interrupted", tone: "neutral" },
};

/** How one run went, by the backend's own rules. */
export function runStatus(run: SyncRunRecord): RunStatus {
  if (run.finishedAt == null) {
    const started = parseServerTimestamp(run.startedAt);
    // An unfinished run older than two hours was killed by a restart.
    return started && Date.now() - started.getTime() > 2 * 60 * 60 * 1000 ? "INTERRUPTED" : "RUNNING";
  }
  if (run.membersFailed === 0 && run.errorSample == null) return "HEALTHY";
  return run.membersOk > 0 ? "DEGRADED" : "FAILING";
}
