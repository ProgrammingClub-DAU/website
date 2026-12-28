"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { newTeam, parseHandles, TeamsForm, type TeamInput } from "@/components/compete/teams-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { apiErrorMessage } from "@/lib/api-error";
import apiClient from "@/lib/axios";

const MAX_MEMBERS = 16;
const RATINGS = Array.from({ length: 28 }, (_, i) => 800 + i * 100);
const DURATIONS = [30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420];
const STARTS_IN = [0, 5, 10, 15, 30, 60];

const inMinutes = (minutes: number) =>
  minutes % 60 === 0 ? `${minutes / 60} ${minutes === 60 ? "hour" : "hours"}` : minutes < 60 ? `${minutes} minutes` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;

/** What is wrong with the teams, or null. */
function teamsError(teams: TeamInput[]): string | null {
  const names = teams.map((t) => t.name.trim().toLowerCase());
  if (names.some((n) => !n)) return "Give every team a name.";
  if (new Set(names).size !== names.length) return "Two teams have the same name.";
  const members = teams.map((t) => parseHandles(t.handles));
  if (members.some((m) => m.length === 0)) return "Every team needs at least one Codeforces handle.";
  if (members.some((m) => m.length > MAX_MEMBERS)) return `A team can have at most ${MAX_MEMBERS} players.`;
  const handles = members.flat().map((h) => h.toLowerCase());
  const repeated = handles.find((h, i) => handles.indexOf(h) !== i);
  return repeated ? `${repeated} is listed twice.` : null;
}

export function MatchCreationForm({ ownHandle }: { ownHandle: string | null }) {
  const router = useRouter();
  const [teams, setTeams] = useState<TeamInput[]>(() => {
    const first = newTeam([], ownHandle ?? "");
    return [first, newTeam([first])];
  });
  const [startsIn, setStartsIn] = useState("5");
  const [startAt, setStartAt] = useState("");
  const [duration, setDuration] = useState(60);
  const [minRating, setMinRating] = useState(800);
  const [maxRating, setMaxRating] = useState(1600);
  const [mode, setMode] = useState<"classic" | "replace">("classic");
  const [increment, setIncrement] = useState(100);
  const [gridSize, setGridSize] = useState("5");
  const [showRatings, setShowRatings] = useState(true);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Every handle must exist. One request covers all of them. */
  const checkHandles = async (handles: string[]) => {
    setProgress("Checking the handles…");
    try {
      await axios.get("https://codeforces.com/api/user.info", { params: { handles: handles.join(";") } });
    } catch (err) {
      // Codeforces names the one it could not find: "handles: User with handle x not found".
      const comment = axios.isAxiosError(err) ? (err.response?.data as { comment?: string } | undefined)?.comment : null;
      const missing = comment?.match(/handle (\S+) not found/i)?.[1];
      throw new Error(
        missing ? `There is no Codeforces user called ${missing}.` : "Codeforces did not answer. Wait a minute and try again."
      );
    }
  };

  /**
   * What the players have already solved, so it can be left off the board. Read
   * by the browser, which spreads the load on Codeforces over the players
   * instead of one server. A player whose list cannot be read is skipped.
   */
  const solvedBefore = async (handles: string[]) => {
    const solved = new Set<string>();
    for (const [i, handle] of handles.entries()) {
      setProgress(`Reading what ${handle} has solved (${i + 1} of ${handles.length})…`);
      try {
        const res = await axios.get("https://codeforces.com/api/user.status", { params: { handle, from: 1, count: 5000 } });
        for (const sub of res.data.result ?? []) {
          if (sub.verdict === "OK" && sub.problem?.contestId) solved.add(`${sub.problem.contestId}-${sub.problem.index}`);
        }
      } catch (err) {
        console.warn(`Could not read the submissions of ${handle}`, err);
      }
      if (i < handles.length - 1) await new Promise((r) => setTimeout(r, 300));
    }
    return [...solved];
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const wrong =
      teamsError(teams) ??
      (maxRating < minRating ? "The hardest rating is below the easiest." : null) ??
      (startsIn === "at" && !(new Date(startAt).getTime() > Date.now()) ? "Choose a start time that has not passed." : null);
    setError(wrong);
    if (wrong) return;

    try {
      const handles = teams.flatMap((t) => parseHandles(t.handles));
      await checkHandles(handles);
      const solvedKeys = await solvedBefore(handles);
      setProgress("Filling the board…");
      // Counted from now, after the lookups, so they do not eat into the wait.
      const startTime = startsIn === "at" ? new Date(startAt) : new Date(Date.now() + Number(startsIn) * 60_000);
      const res = await apiClient.post(
        "/api/compete/matches",
        {
          startTime: startTime.toISOString(),
          durationMinutes: duration,
          minRating,
          maxRating,
          mode,
          gridSize: Number(gridSize),
          replaceIncrement: mode === "replace" ? increment : undefined,
          teams: teams.map((t) => ({ name: t.name.trim(), color: t.color, members: parseHandles(t.handles) })),
          timeoutMinutes: null,
          showRatings,
          solvedKeys,
        },
        { timeout: 60_000 }
      );
      const id = res.data?.id;
      if (!id) throw new Error("The server did not return the new match. Try again.");
      router.push(`/compete/${id}`);
    } catch (err) {
      setError(axios.isAxiosError(err) ? apiErrorMessage(err, "Could not create the match. Try again.") : (err as Error).message);
      setProgress(null);
    }
  };

  const ratingOptions = RATINGS.map((r) => (
    <option key={r} value={r}>
      {r}
    </option>
  ));

  return (
    <form onSubmit={submit} className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section>
        <h2 className="mb-4 font-heading text-xl font-medium">Teams</h2>
        <TeamsForm teams={teams} onChange={setTeams} />
      </section>

      <section>
        <h2 className="mb-4 font-heading text-xl font-medium">Board</h2>
        <div className="space-y-5">
          <div>
            <p className="mb-1.5 text-sm font-medium">Size</p>
            <Segmented
              label="Board size"
              value={gridSize}
              onChange={setGridSize}
              options={["3", "4", "5", "6"].map((n) => ({ value: n, label: `${n} × ${n}` }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Easiest problem" required>
              <Select value={minRating} onChange={(e) => setMinRating(Number(e.target.value))}>
                {ratingOptions}
              </Select>
            </Field>
            <Field label="Hardest problem" required>
              <Select value={maxRating} onChange={(e) => setMaxRating(Number(e.target.value))}>
                {ratingOptions}
              </Select>
            </Field>
            <Field label="Starts" required>
              <Select value={startsIn} onChange={(e) => setStartsIn(e.target.value)}>
                {STARTS_IN.map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? "Right away" : `In ${inMinutes(m)}`}
                  </option>
                ))}
                <option value="at">At a set time</option>
              </Select>
            </Field>
            <Field label="Lasts" required>
              <Select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {DURATIONS.map((m) => (
                  <option key={m} value={m}>
                    {inMinutes(m)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {startsIn === "at" && (
            <Field label="Start time" required>
              <Input type="datetime-local" required value={startAt} onChange={(e) => setStartAt(e.target.value)} />
            </Field>
          )}
          <div>
            <p className="mb-1.5 text-sm font-medium">Mode</p>
            <Segmented
              label="Mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: "classic", label: "Classic" },
                { value: "replace", label: "Replace" },
              ]}
            />
            <p className="mt-1.5 text-meta text-fg-muted">
              {mode === "classic"
                ? "A solved square is yours for good."
                : "A solved problem is swapped for a harder one, and the square can be taken again."}
            </p>
          </div>
          {mode === "replace" && (
            <Field label="Harder by" required>
              <Select value={increment} onChange={(e) => setIncrement(Number(e.target.value))}>
                {[100, 200, 300, 400, 500].map((n) => (
                  <option key={n} value={n}>
                    {n} rating points
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={showRatings}
              onChange={(e) => setShowRatings(e.target.checked)}
              className="size-4 accent-primary"
            />
            Show each problem&apos;s rating on the board
          </label>
        </div>

        <div className="mt-8 border-t border-hairline pt-6">
          {error && (
            <p role="alert" className="mb-4 rounded-control bg-bad/10 p-3 text-sm text-bad">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={progress !== null}>
            {progress ? "Creating…" : "Create match"}
          </Button>
          <p role="status" className="mt-2 min-h-5 text-center text-meta text-fg-muted">
            {progress}
          </p>
        </div>
      </section>
    </form>
  );
}
