"use client";

import { useEffect, useState } from "react";

import { ChartLegend, DailySolvesChart } from "@/components/site/daily-solves-chart";
import { RecentSolvesList } from "@/components/site/recent-solves-list";
import { TopicStrengthChart } from "@/components/site/topic-strength-chart";
import { statsService } from "@/lib/services/stats";
import type { MemberActivity, TopicStrengthResponse } from "@/types/api";

/**
 * A member's recent activity on their profile: problems solved per day over the
 * last 30 days, their level by topic, and their latest Codeforces solves. All of
 * it is public, from the member's own Codeforces and LeetCode history. Focus
 * topics are shown to the owner only (see TopicStrengthChart's "public" viewer).
 */
export function ProfileActivity({ userId, isOwner }: { userId: string; isOwner: boolean }) {
  const [activity, setActivity] = useState<MemberActivity | null>(null);
  const [topics, setTopics] = useState<TopicStrengthResponse | null>(null);

  useEffect(() => {
    let ignore = false;
    const id = Number(userId);
    statsService
      .getActivity(id)
      .then((a) => {
        if (!ignore) setActivity(a);
      })
      .catch(() => undefined);
    statsService
      .getTopics(id)
      .then((t) => {
        if (!ignore) setTopics(t);
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, [userId]);

  const showTopics = topics != null && topics.reason == null && topics.topics.some((t) => t.level != null);
  if (!activity && !showTopics) return null;

  const cf = activity?.daily.reduce((sum, d) => sum + d.codeforces, 0) ?? 0;
  const lc = activity?.daily.reduce((sum, d) => sum + (d.leetcode ?? 0), 0) ?? 0;
  const activeDays = activity?.daily.filter((d) => d.codeforces > 0 || (d.leetcode ?? 0) > 0).length ?? 0;

  return (
    <>
      {activity && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl font-medium tracking-[-0.01em]">Last 30 days</h2>
              <p className="mt-1 text-sm text-fg-muted tabular-nums">
                {cf + lc === 0
                  ? "Nothing solved in this time."
                  : `${cf + lc} solved over ${activeDays} active ${activeDays === 1 ? "day" : "days"}: ${cf} on Codeforces, ${lc} on LeetCode.`}
              </p>
            </div>
            <ChartLegend />
          </div>
          <div className="mt-5">
            <DailySolvesChart daily={activity.daily} />
          </div>
        </section>
      )}

      {showTopics && <TopicStrengthChart data={topics} viewer={isOwner ? "member" : "public"} />}

      {activity && activity.recentSolves.length > 0 && (
        <section>
          <h2 className="mb-4 font-heading text-xl font-medium tracking-[-0.01em]">Recent Codeforces solves</h2>
          <RecentSolvesList solves={activity.recentSolves} columns={2} />
        </section>
      )}
    </>
  );
}
