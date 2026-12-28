"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRightLeft, Pencil, RefreshCw } from "lucide-react";

import { CountUp } from "@/components/effects/count-up";
import { Decode } from "@/components/effects/decode";
import { CpGroupBadge } from "@/components/site/cp-group-badge";
import { BannerGraphic } from "@/components/site/leaderboard/banner-graphic";
import { Section } from "@/components/site/primitives";
import { ProfileActivity } from "@/components/site/profile-activity";
import { ProfileLinks } from "@/components/site/profile-links-card";
import { ProfileSetupNotice, setupIssues } from "@/components/site/profile-setup-notice";
import { RankProgress } from "@/components/site/rank-progress";
import { RatingGraph } from "@/components/site/rating-graph";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ClubRoleBadge } from "@/components/ui/club-role-badge";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { getBannerConfig } from "@/lib/banner-config";
import { CF_RANKS, rankColor, ratingToRank } from "@/lib/cf-ranks";
import { codeforcesService, type CfUserInfo } from "@/lib/services/codeforces";
import { dashboardService } from "@/lib/services/dashboard";
import { leetcodeService } from "@/lib/services/leetcode";
import { statsService } from "@/lib/services/stats";
import { formatServerTimestamp } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import type { MemberStats, Profile, RatingHistoryEntry, StatsPeriod } from "@/types/api";

// Only the owner opens these, so nobody else downloads them.
const ProfileEditor = dynamic(() => import("@/components/site/profile-editor").then((m) => m.ProfileEditor));
const BannerPicker = dynamic(() => import("@/components/site/leaderboard/banner-picker").then((m) => m.BannerPicker));

const PERIODS: { value: StatsPeriod; label: string }[] = [
  { value: "WEEK", label: "Week" },
  { value: "MONTH", label: "Month" },
  { value: "YEAR", label: "Year" },
  { value: "ALL_TIME", label: "All time" },
];

export default function ProfileDashboard({ userId, initialName }: { userId: string; initialName: string | null }) {
  const user = useAuthStore((s) => s.user);
  const isOwner = user != null && String(user.id) === userId;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setProfile(isOwner ? await dashboardService.getProfile() : await dashboardService.getUserProfileById(userId));
      setFailed(false);
    } catch (err) {
      console.error("Failed to load the profile:", err);
      setFailed(true);
    }
  }, [userId, isOwner]);

  useEffect(() => {
    load();
  }, [load]);

  if (!profile) {
    return (
      <Section className="pt-10">
        {failed ? (
          <Notice tone="error" title="Could not load this profile" action={<Button onClick={load}>Try again</Button>}>
            It may not exist, or the server may be waking up.
          </Notice>
        ) : (
          <div role="status">
            <span className="sr-only">Loading</span>
            <Skeleton className="h-28 rounded-panel" />
            <div className="mt-5 flex items-center gap-5">
              <Skeleton className="size-24 rounded-full" />
              {initialName ? (
                <h1 className="font-heading text-3xl font-medium tracking-[-0.02em]">{initialName}</h1>
              ) : (
                <Skeleton className="h-9 w-56" />
              )}
            </div>
            <Skeleton className="mt-10 h-80" />
          </div>
        )}
      </Section>
    );
  }

  return <ProfileView userId={userId} profile={profile} isOwner={isOwner} viewerId={user?.id ?? null} reload={load} />;
}

function ProfileView({
  userId,
  profile,
  isOwner,
  viewerId,
  reload,
}: {
  userId: string;
  profile: Profile;
  isOwner: boolean;
  viewerId: number | null;
  reload: () => void;
}) {
  const [cfInfo, setCfInfo] = useState<CfUserInfo | null>(null);
  const [cfHistory, setCfHistory] = useState<RatingHistoryEntry[] | null>(null);
  const [lcHistory, setLcHistory] = useState<RatingHistoryEntry[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [choosingBanner, setChoosingBanner] = useState(false);
  const { codeforcesHandle, leetcodeHandle } = profile;

  // Read from Codeforces and LeetCode after the page is already up, so a slow
  // answer from them never holds the profile back.
  useEffect(() => {
    let ignore = false;
    setCfInfo(null);
    setCfHistory(null);
    if (codeforcesHandle) {
      codeforcesService
        .getUserInfo(codeforcesHandle)
        .then((info) => !ignore && setCfInfo(info))
        .catch(() => undefined);
      codeforcesService
        .getRatingHistory(codeforcesHandle)
        .then((history) => !ignore && setCfHistory(history))
        .catch(() => !ignore && setCfHistory([]));
    } else {
      setCfHistory([]);
    }
    return () => {
      ignore = true;
    };
  }, [codeforcesHandle]);

  useEffect(() => {
    let ignore = false;
    setLcHistory(null);
    (leetcodeHandle ? leetcodeService.getContestHistory(leetcodeHandle) : Promise.resolve([])).then(
      (history) => !ignore && setLcHistory(history)
    );
    return () => {
      ignore = true;
    };
  }, [leetcodeHandle]);

  const rating = cfInfo?.rating ?? profile.rating;
  const rank = CF_RANKS.find((r) => r.key === ratingToRank(rating));
  const maxRating = Math.max(cfInfo?.maxRating ?? 0, profile.maxRating ?? 0, rating ?? 0);
  const hasSetupIssues = isOwner && setupIssues(profile).length > 0;
  const missing = [
    !profile.name?.trim() && "name",
    !profile.codeforcesHandle?.trim() && "Codeforces handle",
    !profile.phoneNumber?.trim() && "phone number",
    !profile.academicYear && "year of study",
  ].filter(Boolean);

  return (
    <>
      <Section className="pt-6 md:pt-8">
        <div className="relative h-24 overflow-hidden rounded-panel sm:h-32">
          <BannerGraphic banner={getBannerConfig(profile.equippedBannerId)} />
          {isOwner && (
            <button
              type="button"
              onClick={() => setChoosingBanner(true)}
              className="absolute right-3 bottom-3 rounded-control bg-black/65 px-3 py-1.5 text-meta font-semibold text-white transition-colors hover:bg-black/85"
            >
              Change banner
            </button>
          )}
        </div>

        <div className="flex flex-col gap-x-6 gap-y-4 px-1 sm:flex-row sm:items-start sm:px-6">
          {/* A ring in their rank's colour. */}
          <span
            className="relative -mt-14 w-fit rounded-full bg-background p-[3px] ring-4 ring-background"
            style={{ background: rating && rank ? rankColor(rank.key) : undefined }}
          >
            <Avatar src={profile.avatarUrl || cfInfo?.titlePhoto} name={profile.name} size={116} className="ring-3 ring-background ring-inset" />
          </span>
          <div className="min-w-0 flex-1 sm:pt-4">
            <h1 className="font-heading text-[clamp(1.75rem,4vw,2.5rem)] leading-tight font-medium tracking-[-0.02em] text-balance">
              <Decode text={profile.name} />
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {profile.clubRole && <ClubRoleBadge clubRole={profile.clubRole} />}
              {profile.batchYear && <Pill>Batch {profile.batchYear}</Pill>}
              {profile.isPlatformCreator && <Pill>Built this site</Pill>}
              {isOwner && <CpGroupBadge />}
            </div>
          </div>
          <div className="flex gap-2 sm:pt-5">
            {isOwner ? (
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil aria-hidden /> Edit profile
              </Button>
            ) : (
              viewerId != null && (
                <Button asChild variant="outline">
                  <Link href={`/compare?a=${viewerId}&b=${userId}`}>
                    <ArrowRightLeft aria-hidden /> Compare with me
                  </Link>
                </Button>
              )
            )}
          </div>
        </div>

        {isOwner && (
          <div className="mt-6">
            <ProfileSetupNotice profile={profile} onFix={() => setEditing(true)} />
            {!hasSetupIssues && missing.length > 0 && (
              <p className="rounded-panel bg-surface-2 px-4 py-3 text-sm">
                Still missing from your profile: {missing.join(", ")}.{" "}
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Add it
                </button>
              </p>
            )}
          </div>
        )}
      </Section>

      <Section className="grid gap-x-14 gap-y-12 pt-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-14">
          <RatingSection
            cfHistory={cfHistory}
            lcHistory={lcHistory}
            hasCf={Boolean(codeforcesHandle)}
            hasLc={Boolean(leetcodeHandle)}
          />
          <ProfileActivity userId={userId} isOwner={isOwner} />
        </div>

        <aside className="space-y-10 max-lg:order-first">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
            <Fact label="Codeforces">
              <span style={{ color: rating && rank ? rankColor(rank.key) : undefined }}>{rating ? <CountUp value={rating} /> : "Unrated"}</span>
              {rating ? (
                <span className="block text-meta font-normal text-fg-muted">
                  {rank?.name}, best {maxRating}
                </span>
              ) : null}
            </Fact>
            <Fact label="LeetCode">{profile.leetcodeRating ? <CountUp value={profile.leetcodeRating} /> : "Unrated"}</Fact>
          </dl>
          {rating ? <RankProgress rating={rating} /> : null}

          <SolveStats userId={userId} isOwner={isOwner} />

          <div>
            <h2 className="mb-1 text-body font-bold">Profiles</h2>
            <ProfileLinks
              isOwner={isOwner}
              onAdd={() => setEditing(true)}
              links={[
                { platform: "codeforces", value: profile.codeforcesHandle, rating },
                { platform: "leetcode", value: profile.leetcodeHandle, rating: profile.leetcodeRating },
                { platform: "codechef", value: profile.codechefUrl },
                { platform: "atcoder", value: profile.atcoderUrl },
                { platform: "github", value: profile.githubUrl },
                { platform: "linkedin", value: profile.linkedinUrl },
              ]}
            />
          </div>

          {/* Whether the phone number arrived at all is the server's decision:
              committee members publish theirs, everyone else's reaches admins
              only. A number in hand is one this viewer may see. */}
          <dl className="space-y-3 border-t border-hairline pt-5 text-sm">
            {isOwner && <Detail label="Email">{profile.email}</Detail>}
            {profile.phoneNumber && (
              <Detail label="Phone">
                <a href={`tel:${profile.phoneNumber}`} className="underline-offset-4 hover:underline">
                  {profile.phoneNumber}
                </a>
              </Detail>
            )}
            <Detail label="Member since">
              {formatServerTimestamp(profile.createdAt, { month: "long", year: "numeric" })}
            </Detail>
          </dl>
        </aside>
      </Section>

      {isOwner && editing && (
        <ProfileEditor profile={profile} open={editing} onOpenChange={setEditing} onSaved={reload} />
      )}
      {isOwner && choosingBanner && (
        <BannerPicker
          open={choosingBanner}
          onClose={() => setChoosingBanner(false)}
          onEquipped={reload}
          owner={{
            equippedBannerId: profile.equippedBannerId || "rookie",
            maxRating: profile.maxRating ?? profile.rating ?? 0,
            isPlatformCreator: profile.isPlatformCreator,
          }}
        />
      )}
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-meta text-fg-muted">{label}</dt>
      <dd className="mt-0.5 font-heading text-2xl leading-tight font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-meta text-fg-muted">{label}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </div>
  );
}

function RatingSection({
  cfHistory,
  lcHistory,
  hasCf,
  hasLc,
}: {
  cfHistory: RatingHistoryEntry[] | null;
  lcHistory: RatingHistoryEntry[] | null;
  hasCf: boolean;
  hasLc: boolean;
}) {
  const [picked, setPicked] = useState<"CODEFORCES" | "LEETCODE" | null>(null);
  // Opens on whichever has something to show, Codeforces first.
  const platform = picked ?? (cfHistory?.length === 0 && lcHistory?.length ? "LEETCODE" : "CODEFORCES");
  const history = platform === "CODEFORCES" ? cfHistory : lcHistory;
  const linked = platform === "CODEFORCES" ? hasCf : hasLc;
  const name = platform === "CODEFORCES" ? "Codeforces" : "LeetCode";

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-xl font-medium tracking-[-0.01em]">Contest rating</h2>
        <Segmented
          label="Platform"
          value={platform}
          onChange={setPicked}
          options={[
            { value: "CODEFORCES", label: "Codeforces" },
            { value: "LEETCODE", label: "LeetCode" },
          ]}
        />
      </div>
      {history === null ? (
        <Skeleton className="h-80" />
      ) : history.length > 0 ? (
        <RatingGraph key={platform} data={history} platform={platform} />
      ) : (
        <Notice title={linked ? `No rated ${name} contests yet` : `No ${name} account linked`} />
      )}
    </section>
  );
}

/** Problems and contests over a period, from the club's own sync. */
function SolveStats({ userId, isOwner }: { userId: string; isOwner: boolean }) {
  const [period, setPeriod] = useState<StatsPeriod>("ALL_TIME");
  const [stats, setStats] = useState<MemberStats | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let ignore = false;
    statsService
      .getMemberStats(Number(userId), period)
      .then((data) => !ignore && setStats(data))
      .catch((err) => console.error("Failed to load member stats:", err));
    return () => {
      ignore = true;
    };
  }, [userId, period]);

  const sync = async () => {
    setSyncing(true);
    try {
      toast.success((await dashboardService.syncStats()) || "Sync started. New solves appear in a few minutes.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not start a sync. Try again later."));
    } finally {
      setSyncing(false);
    }
  };

  const show = (value: number | null | undefined) => (value == null ? "–" : value.toLocaleString("en-IN"));
  const difficulty = stats?.leetcode?.lcDifficulty;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-body font-bold">Solves and contests</h2>
        {isOwner && (
          <Button variant="ghost" size="xs" onClick={sync} disabled={syncing} title="Fetch your latest solves now">
            <RefreshCw className={syncing ? "animate-spin" : undefined} aria-hidden /> Sync
          </Button>
        )}
      </div>
      <Segmented label="Period" options={PERIODS} value={period} onChange={setPeriod} className="w-full [&>button]:flex-1 [&>button]:justify-center [&>button]:px-1.5" />
      <table className="w-full text-sm tabular-nums">
        <thead className="text-meta text-fg-muted">
          <tr>
            <th className="pb-1.5 text-left font-medium">
              <span className="sr-only">Platform</span>
            </th>
            <th className="pb-1.5 text-right font-medium">Solved</th>
            <th className="pb-1.5 text-right font-medium">Contests</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline border-t border-hairline">
          {[
            { name: "Codeforces", solved: stats?.codeforces?.solved, contests: stats?.codeforces?.contests },
            { name: "LeetCode", solved: stats?.leetcode?.solved, contests: stats?.leetcode?.contests },
          ].map((line) => (
            <tr key={line.name}>
              <th scope="row" className="py-2 text-left font-medium">
                {line.name}
              </th>
              <td className="py-2 text-right font-semibold">{show(line.solved)}</td>
              <td className="py-2 text-right font-semibold">{show(line.contests)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row" className="py-2 text-left font-bold">
              Total
            </th>
            <td className="py-2 text-right font-bold">
              {show(stats?.overall.solved)}
              {stats?.overall.solvedPartial && <span title="One platform has no data for this period">*</span>}
            </td>
            <td className="py-2 text-right font-bold">{show(stats?.overall.contests)}</td>
          </tr>
        </tbody>
      </table>
      <div className="space-y-1 text-meta text-fg-muted">
        {stats?.codeforces?.avgProblemRating != null && (
          <p>Average Codeforces problem solved: {Math.round(stats.codeforces.avgProblemRating)}</p>
        )}
        {difficulty && (
          <p>
            LeetCode: {show(difficulty.easy)} easy, {show(difficulty.medium)} medium, {show(difficulty.hard)} hard
          </p>
        )}
      </div>
    </div>
  );
}
