import { Notice } from "@/components/ui/notice";
import type { TopicStrengthResponse } from "@/types/api";
import { MIN_SOLVES_FOR_FOCUS, topicLabel } from "@/lib/practice";
import { cn } from "@/lib/utils";

interface TopicStrengthChartProps {
  data: TopicStrengthResponse;
  /**
   * Who is looking. "member" is the member themselves ("you"); "admin" and
   * "public" word it about them ("they"). "public" also leaves out the focus
   * topics: a member's weakest topics are for them and the admins, not visitors.
   */
  viewer?: "member" | "admin" | "public";
}

/**
 * The member's estimated level in each core topic, on the Codeforces rating
 * scale, with their focus topics marked and their overall level as a guide line.
 */
export function TopicStrengthChart({ data, viewer = "member" }: TopicStrengthChartProps) {
  const third = viewer !== "member";
  const showFocus = viewer !== "public";
  const topics = (data.topics ?? [])
    .filter((t) => t.level != null)
    .sort((a, b) => (b.level ?? 0) - (a.level ?? 0) || a.tag.localeCompare(b.tag));

  if (topics.length === 0) {
    return (
      <Notice title="No topic levels yet">
        Solve a few problems on Codeforces and check back after the next sync.
      </Notice>
    );
  }

  const overall = data.overallLevel ?? null;
  const highest = Math.max(...topics.map((t) => t.level ?? 0), overall ?? 0);
  // Bars run from the bottom of the rating scale to just past the highest level.
  const scaleMin = 800;
  const scaleMax = Math.ceil((highest + 100) / 100) * 100;
  const position = (level: number) =>
    Math.min(100, Math.max(3, ((level - scaleMin) / (scaleMax - scaleMin)) * 100));
  const ratedSolves = data.ratedSolves ?? 0;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-heading text-xl font-medium tracking-[-0.01em]">
          {third ? "Level by topic" : "Your level by topic"}
        </h2>
        <p className="mt-1 max-w-[64ch] text-sm text-fg-muted text-pretty">
          On the Codeforces scale, from the hardest problems {third ? "they have" : "you have"} solved. At 1400,{" "}
          {third ? "they solve" : "you solve"} 1400-rated problems about half the time.
          {overall != null && ` The marker on each bar is ${third ? "their" : "your"} overall level, ${overall}.`}
        </p>
      </div>

      {showFocus && ratedSolves < MIN_SOLVES_FOR_FOCUS && (
        <p className="rounded-control bg-surface-2 px-3.5 py-2.5 text-sm">
          Focus topics are picked from {MIN_SOLVES_FOR_FOCUS} solved rated problems. {third ? "They have" : "You have"}{" "}
          {ratedSolves}, so these levels are a first estimate.
        </p>
      )}

      <ul className="grid gap-x-10 gap-y-3 md:grid-cols-2">
        {topics.map((topic) => {
          const level = topic.level ?? scaleMin;
          const weak = showFocus && topic.weak;
          return (
            <li key={topic.tag} className="grid grid-cols-[8.5rem_1fr_2.75rem] items-center gap-3 text-sm">
              <span className="truncate font-medium" title={`${topic.memberSolves} solved`}>
                {topicLabel(topic.tag)}
              </span>
              <span className="relative h-2 rounded-full bg-surface-3">
                <span
                  className={cn("absolute inset-y-0 left-0 rounded-full", weak ? "bg-warn" : "bg-primary")}
                  style={{ width: `${position(level)}%` }}
                />
                {overall != null && (
                  <span
                    aria-hidden
                    className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground"
                    style={{ left: `${position(overall)}%` }}
                  />
                )}
              </span>
              <span className={cn("text-right font-semibold tabular-nums", weak && "text-warn")}>
                {level}
                {weak && <span className="sr-only"> (focus topic)</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {showFocus && topics.some((t) => t.weak) && (
        <p className="flex items-center gap-2 text-meta text-fg-muted">
          <span aria-hidden className="size-2.5 rounded-sm bg-warn" /> Focus topics: the weakest, and where practice is aimed.
        </p>
      )}
    </section>
  );
}
