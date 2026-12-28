"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Crown, Flame, RefreshCw, Rocket, type LucideIcon } from "lucide-react";

import { AdminBody, AdminHeader, useConfirm } from "@/components/admin/ui";
import { CountUp } from "@/components/effects/count-up";
import { Tilt } from "@/components/effects/tilt";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { todayIst } from "@/lib/cp-group";
import { awardsService } from "@/lib/services/awards";
import { formatDay } from "@/lib/utils";
import { AWARD_TYPE_LABELS, type AwardType, type WeeklyAwardDto } from "@/types/api";

const AWARDS: Record<AwardType, { icon: LucideIcon; color: string; unit: (a: WeeklyAwardDto) => string }> = {
  CODER_OF_THE_WEEK: { icon: Crown, color: "var(--medal)", unit: () => "points" },
  MOST_SOLVED: { icon: Flame, color: "var(--cf-master)", unit: () => "problems solved" },
  BIGGEST_RATING_JUMP: { icon: Rocket, color: "var(--cf-specialist)", unit: (a) => `rating on ${a.platform === "LEETCODE" ? "LeetCode" : "Codeforces"}` },
};

const ORDER = Object.keys(AWARDS) as AwardType[];

/** Calendar days as yyyy-mm-dd, moved without a timezone getting involved. */
function addDays(day: string, days: number): string {
  return new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);
}
/** The Monday on or before a day. Weeks run Monday to Monday, in IST. */
const mondayOf = (day: string) => addDays(day, -((new Date(day).getUTCDay() + 6) % 7));

export function AwardsManager() {
  // Awards exist only for weeks that are over; the server refuses the current one.
  const [latest] = useState(() => addDays(mondayOf(todayIst()), -7));
  const [week, setWeek] = useState(latest);
  const [loaded, setLoaded] = useState<{ week: string; awards: WeeklyAwardDto[]; error?: string } | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    let ignore = false;
    awardsService
      .getWeek(week)
      .then((awards) => !ignore && setLoaded({ week, awards }))
      .catch((err) => !ignore && setLoaded({ week, awards: [], error: apiErrorMessage(err, "Try again in a minute.") }));
    return () => {
      ignore = true;
    };
  }, [week]);

  const current = loaded?.week === week ? loaded : null;
  const recompute = () =>
    confirm({
      title: "Recalculate this week's awards?",
      description: "The awards of this week are replaced, using the solves and rating changes on record now. Winners can change.",
      confirmLabel: "Recalculate",
      danger: false,
      failure: "Could not recalculate the awards.",
      run: async () => {
        const awards = await awardsService.recompute(week);
        setLoaded({ week, awards });
        toast.success(awards.length === 0 ? "Nobody qualified that week." : "The awards are up to date.");
      },
    });

  return (
    <>
      <AdminHeader
        tab="awards"
        actions={
          <Button variant="outline" onClick={recompute}>
            <RefreshCw aria-hidden /> Recalculate
          </Button>
        }
      />
      <AdminBody>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1.5">
            <Button variant="outline" size="icon" aria-label="Week before" onClick={() => setWeek(addDays(week, -7))}>
              <ChevronLeft aria-hidden />
            </Button>
            <Button variant="outline" size="icon" aria-label="Week after" disabled={week >= latest} onClick={() => setWeek(addDays(week, 7))}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
          <p className="font-heading text-lg font-medium" aria-live="polite">
            {formatDay(week, { day: "numeric", month: "long" })} to {formatDay(addDays(week, 6))}
          </p>
          <label className="flex items-center gap-2.5 text-sm text-fg-muted sm:ml-auto">
            Jump to
            <Input
              type="date"
              max={addDays(latest, 6)}
              value={week}
              onChange={(e) => {
                const day = e.target.value;
                if (day) setWeek(mondayOf(day) > latest ? latest : mondayOf(day));
              }}
              className="w-auto"
            />
          </label>
        </div>

        {!current ? (
          <div className="grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-64 rounded-panel" />
            ))}
          </div>
        ) : current.error ? (
          <Notice tone="error" title="The awards could not be loaded">
            {current.error}
          </Notice>
        ) : current.awards.length === 0 ? (
          <Notice title="No awards for this week" action={<Button onClick={recompute}>Calculate them</Button>}>
            They are calculated on their own every Monday at 00:30 IST. If that was missed, do it here.
          </Notice>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {ORDER.flatMap((type) => current.awards.filter((a) => a.awardType === type)).map((award) => (
              <AwardCard key={award.id} award={award} />
            ))}
          </div>
        )}
      </AdminBody>
      {confirmDialog}
    </>
  );
}

function AwardCard({ award }: { award: WeeklyAwardDto }) {
  const { icon: Icon, color, unit } = AWARDS[award.awardType];
  return (
    <Tilt
      degrees={9}
      className="relative isolate flex h-full flex-col gap-5 overflow-hidden rounded-panel border border-border bg-surface p-6"
      style={{ backgroundImage: `radial-gradient(18rem 12rem at 100% 0, color-mix(in srgb, ${color} 18%, transparent), transparent)` }}
    >
      <Icon aria-hidden className="absolute -top-4 -right-4 -z-10 size-28 opacity-15" style={{ color }} strokeWidth={1.25} />
      <h2 className="text-sm font-semibold" style={{ color }}>
        {AWARD_TYPE_LABELS[award.awardType]}
      </h2>
      <p>
        <span className="font-heading text-5xl leading-none font-medium tracking-[-0.03em]">
          {award.awardType === "BIGGEST_RATING_JUMP" && "+"}
          <CountUp value={award.metricValue} />
        </span>
        <span className="ml-2 text-sm text-fg-muted">{unit(award)}</span>
      </p>
      <div className="mt-auto flex items-center gap-3">
        <Avatar src={award.avatarUrl} name={award.userName} size={40} />
        <div className="min-w-0">
          <Link href={`/profile/${award.userId}`} className="block truncate text-body font-semibold underline-offset-4 hover:underline">
            {award.userName}
          </Link>
          {award.codeforcesHandle && <p className="truncate text-meta text-fg-muted">{award.codeforcesHandle}</p>}
        </div>
      </div>
    </Tilt>
  );
}
