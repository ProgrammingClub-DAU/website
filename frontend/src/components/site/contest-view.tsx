"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";

import { PageHeader, Section } from "@/components/site/primitives";
import { RanklistTable } from "@/components/site/ranklist-table";
import { UpsolveMatrix } from "@/components/site/upsolve-matrix";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { contestKindLabel, formatDuration } from "@/lib/contests";
import { contestService } from "@/lib/services/contests";
import { formatServerTimestamp } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import type { ClubContestDetailDto, UpsolveMatrixDto } from "@/types/api";

/** One contest: its ranklist and its upsolving, with the tab kept in the address. */
export function ContestView({
  initialDetail,
  initialUpsolve,
}: {
  initialDetail: ClubContestDetailDto;
  initialUpsolve: UpsolveMatrixDto | null;
}) {
  const [detail, setDetail] = useState(initialDetail);
  const [upsolve, setUpsolve] = useState(initialUpsolve);
  const [syncing, setSyncing] = useState(false);
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === "ROLE_ADMIN" || role === "ADMIN";
  const tab = useSearchParams().get("tab") === "upsolve" ? "upsolve" : "ranklist";
  const { contest } = detail;

  const sync = async () => {
    setSyncing(true);
    try {
      setDetail(await contestService.sync(contest.id));
      setUpsolve(await contestService.getUpsolve(contest.id));
      toast.success("Standings are up to date with Codeforces.");
    } catch (err) {
      toast.error(`Could not sync the standings. ${apiErrorMessage(err, "Try again in a minute.")}`);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      <PageHeader
        algorithm="sieve"
        back={{ href: "/contests", label: "Contests" }}
        title={contest.name}
        description={
          <>
            {contestKindLabel(contest.kind)} on{" "}
            {formatServerTimestamp(contest.startsAt, { day: "numeric", month: "long", year: "numeric" })}
            {contest.seasonName && `, part of ${contest.seasonName}`}. {formatDuration(contest.durationSeconds)},{" "}
            {contest.participantCount} took part.
          </>
        }
        actions={
          <>
            {contest.url && (
              <Button asChild variant="outline">
                <a href={contest.url} target="_blank" rel="noopener noreferrer">
                  Open on Codeforces <ExternalLink aria-hidden />
                </a>
              </Button>
            )}
            {isAdmin && (
              <Button variant="outline" onClick={sync} disabled={syncing}>
                <RefreshCw className={syncing ? "animate-spin" : undefined} aria-hidden />
                {syncing ? "Syncing…" : "Sync standings"}
              </Button>
            )}
          </>
        }
      >
        <Segmented
          label="View"
          value={tab}
          // The page already holds both tables, so the address changes without a trip to the server.
          onChange={(next) =>
            window.history.replaceState(null, "", `/contests/${contest.id}${next === "upsolve" ? "?tab=upsolve" : ""}`)
          }
          options={[
            { value: "ranklist", label: "Ranklist" },
            { value: "upsolve", label: "Upsolving" },
          ]}
        />
      </PageHeader>
      <Section>
        {tab === "ranklist" ? (
          <RanklistTable data={detail} />
        ) : upsolve ? (
          <UpsolveMatrix data={upsolve} />
        ) : (
          <Notice title="No upsolving recorded for this contest" />
        )}
        {contest.lastSyncedAt && (
          <p className="mt-4 text-meta text-fg-muted">
            Last read from Codeforces on {formatServerTimestamp(contest.lastSyncedAt)}.
          </p>
        )}
      </Section>
    </>
  );
}
