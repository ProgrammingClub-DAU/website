import { SYNC_JOBS, SYNC_STATUS } from "@/lib/sync-jobs";
import { cn } from "@/lib/utils";
import type { SyncHealthDto } from "@/types/api";

const LIGHT = {
  ok: "bg-ok",
  warn: "bg-warn",
  bad: "bg-bad animate-pulse",
  info: "bg-info animate-pulse",
  primary: "bg-primary",
  neutral: "bg-surface-3",
} as const;

/** One lamp a job, like the tests of a submission: all green is accepted. */
export function SyncLights({ health, className }: { health: SyncHealthDto[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {SYNC_JOBS.map(({ job, label }) => {
        const status = SYNC_STATUS[health.find((h) => h.job === job)?.status ?? "NEVER_RUN"];
        return (
          <li key={job} title={`${label}: ${status.label}`} className={cn("h-7 min-w-4 flex-1 rounded-xs", LIGHT[status.tone])}>
            <span className="sr-only">
              {label}: {status.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
