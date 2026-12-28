"use client";

import axios from "axios";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";

import type { Match } from "@/components/compete/types";
import { pixelBurst } from "@/components/effects/pixel-burst";
import { CopyLinkButton } from "@/components/site/copy-link-button";
import { PageHeader, Section } from "@/components/site/primitives";
import { SignInNotice } from "@/components/site/sign-in-notice";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import apiClient from "@/lib/axios";
import { boardOf, formatClock, ownersOf, solvesOf, teamOf, teamStyle, winOf } from "@/lib/compete";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";

const POLL_MS = 20_000;
/** Codeforces allows about five requests a second from one address. */
const CODEFORCES_GAP_MS = 200;
const TILE_TEXT: Record<number, string> = { 3: "text-body", 4: "text-sm", 5: "text-xs sm:text-sm", 6: "text-xs" };

const fetchMatch = async (id: string) => (await apiClient.get<Match>(`/api/compete/matches/${id}`)).data;

export default function MatchPage() {
  const params = useParams<{ id: string }>();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (isAuthenticated) return <MatchView key={params.id} id={params.id} />;
  return (
    <>
      <PageHeader title="Match" back={{ href: "/compete", label: "CP Bingo" }} />
      <Section>
        <SignInNotice title="Sign in to open this match" next={`/compete/${params.id}`} />
      </Section>
    </>
  );
}

function MatchView({ id }: { id: string }) {
  const [match, setMatch] = useState<Match | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let ignore = false;
    fetchMatch(id)
      .then((data) => !ignore && setMatch(data))
      .catch((err) => {
        console.error("Could not load the match:", err);
        if (!ignore) setMissing(true);
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  if (match) return <Board match={match} onChange={setMatch} />;
  return (
    <>
      <PageHeader algorithm="knight" title={`Match ${id}`} back={{ href: "/compete", label: "CP Bingo" }} />
      <Section>
        {missing ? (
          <Notice
            tone="error"
            title="Could not open this match"
            action={
              <Button asChild variant="outline">
                <Link href="/compete/create">Start a new match</Link>
              </Button>
            }
          >
            Check the code in the link, then refresh the page.
          </Notice>
        ) : (
          <div role="status">
            <span className="sr-only">Loading</span>
            <Skeleton className="aspect-square max-w-3xl" />
          </div>
        )}
      </Section>
    </>
  );
}

function Board({ match, onChange }: { match: Match; onChange: (match: Match) => void }) {
  const board = useMemo(() => boardOf(match), [match]);
  const owners = useMemo(() => ownersOf(match), [match]);
  const solves = useMemo(() => solvesOf(match), [match]);
  const win = winOf(owners, match.gridSize);

  const start = new Date(match.startTime).getTime();
  const now = useNow();
  // The server shortens a won match to one minute, so its end time cannot be
  // used for one: a winning line is what says it is over.
  const end = start + match.durationMinutes * 60_000;
  const phase = win || now >= end ? "over" : now < start ? "waiting" : "running";
  usePolling(match, phase === "running", onChange);

  const scores = match.teams
    .map((team) => ({ team, squares: board.filter((p) => owners.get(p.position)?.team === team.color).length }))
    .sort((a, b) => b.squares - a.squares);
  const winner = win ? teamOf(match, win.team) : undefined;
  const leads = scores.filter((s) => s.squares === scores[0]?.squares);
  const result = winner
    ? `${winner.name} won with ${win!.line}`
    : (scores[0]?.squares ?? 0) === 0
      ? "Time is up. Nobody took a square."
      : leads.length > 1
        ? `Time is up. ${leads.map((s) => s.team.name).join(" and ")} tied on ${scores[0].squares} squares.`
        : `${scores[0]?.team.name} won on squares, ${scores[0]?.squares}`;

  // Only for a win that happens while watching, not when a finished match is opened.
  const wasRunning = useRef(false);
  const wonBy = winner?.name;
  useEffect(() => {
    if (phase === "running") wasRunning.current = true;
    if (!wonBy || !wasRunning.current) return;
    wasRunning.current = false;
    notify(`${wonBy} won the match`);
    import("canvas-confetti").then((m) =>
      m.default({ particleCount: 160, spread: 100, origin: { y: 0.3 }, disableForReducedMotion: true })
    );
  }, [phase, wonBy]);

  // A square that is taken while watching goes off in pixels.
  const squares = useRef<HTMLUListElement>(null);
  const seen = useRef(owners);
  useEffect(() => {
    for (const position of owners.keys()) {
      if (!seen.current.has(position)) pixelBurst(squares.current?.querySelector(`[data-square="${position}"]`) ?? null);
    }
    seen.current = owners;
  }, [owners]);

  return (
    <>
      <PageHeader
        algorithm="knight"
        back={{ href: "/compete", label: "CP Bingo" }}
        title={
          phase === "waiting" ? (
            <>
              Starts in <Clock ms={start - now} />
            </>
          ) : phase === "running" ? (
            <>
              <Clock ms={end - now} /> left
            </>
          ) : (
            result
          )
        }
        description={
          phase === "waiting"
            ? "The board appears when the match starts. Send the link to everyone playing."
            : phase === "running"
              ? "Pick a square, solve it on Codeforces, and keep this page open so solves are counted."
              : undefined
        }
        actions={
          <>
            <CopyLinkButton />
            {phase !== "over" && <NotifyButton />}
            {phase === "over" && (
              <Button asChild variant="outline">
                <Link href="/compete/create">New match</Link>
              </Button>
            )}
          </>
        }
      />

      <Section className="grid gap-x-12 gap-y-10 pb-20 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 max-lg:order-last">
          {phase === "waiting" ? (
            <div
              className="grid gap-1.5 sm:gap-2"
              style={{ gridTemplateColumns: `repeat(${match.gridSize}, minmax(0, 1fr))` }}
              aria-hidden
            >
              {Array.from({ length: match.gridSize ** 2 }, (_, i) => (
                <div key={i} className="aspect-square rounded-control bg-surface-2" />
              ))}
            </div>
          ) : (
            <ul ref={squares} className="grid gap-1.5 sm:gap-2" style={{ gridTemplateColumns: `repeat(${match.gridSize}, minmax(0, 1fr))` }}>
              {board.map((problem) => {
                const owner = owners.get(problem.position);
                return (
                  <li key={problem.position} data-square={problem.position}>
                    <a
                      href={problem.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={owner && teamStyle(owner.team)}
                      className={cn(
                        "flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden rounded-control p-1.5 text-center transition-colors sm:p-3",
                        TILE_TEXT[match.gridSize],
                        !owner && "bg-surface-2 hover:bg-surface-3",
                        win?.positions.includes(problem.position) && "ring-3 ring-foreground"
                      )}
                    >
                      {match.showRatings !== false && <span className="font-bold tabular-nums">{problem.rating}</span>}
                      <span className="line-clamp-2 leading-tight break-words sm:line-clamp-3">{problem.name}</span>
                      {owner && (
                        <span className="max-w-full truncate text-xs font-semibold max-sm:sr-only">{owner.handle}</span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <aside className="space-y-8">
          <section>
            <h2 className="mb-2 text-body font-bold">Teams</h2>
            <ul className="space-y-2">
              {scores.map(({ team, squares }) => (
                <li key={team.color} className="flex items-center gap-3">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-control font-heading text-lead font-medium tabular-nums"
                    style={teamStyle(team.color)}
                  >
                    {squares}
                    <span className="sr-only"> squares</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">{team.name}</span>
                    <span className="block truncate text-meta text-fg-muted" title={team.members.join(", ")}>
                      {team.members.join(", ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          {phase !== "waiting" && (
            <section className="max-lg:hidden">
              <h2 className="mb-2 text-body font-bold">Solves</h2>
              {solves.length === 0 ? (
                <p className="text-sm text-fg-muted">None yet.</p>
              ) : (
                <ol className="max-h-96 space-y-2.5 overflow-y-auto text-sm">
                  {[...solves].reverse().map((solve) => (
                    <li key={`${solve.problem.contestId}-${solve.problem.index}-${solve.timestamp}`} className="flex gap-2.5">
                      <span
                        aria-hidden
                        className="mt-1.5 size-2.5 shrink-0 rounded-full"
                        style={{ background: teamStyle(teamOf(match, solve.team)?.color ?? solve.team).background }}
                      />
                      <span className="min-w-0">
                        <span className="font-semibold">{solve.handle}</span> solved{" "}
                        {solve.problem.name ?? `${solve.problem.contestId}${solve.problem.index}`}
                        <span className="block text-meta text-fg-muted">
                          {new Date(solve.timestamp).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
        </aside>
      </Section>
    </>
  );
}

function Clock({ ms }: { ms: number }) {
  return <span className="tabular-nums">{formatClock(ms)}</span>;
}

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** Tells the player about something in another tab, if they said yes to that. */
function notify(text: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    new Notification("CP Bingo", { body: text });
  } catch {
    // Some mobile browsers only allow these from a service worker.
  }
}

/** Asks for notifications, on a click: browsers ignore a request nobody made. */
function NotifyButton() {
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  useEffect(() => {
    if ("Notification" in window) setPermission(Notification.permission);
  }, []);
  if (permission !== "default") return null;
  return (
    <Button
      variant="outline"
      onClick={async () => {
        const answer = await Notification.requestPermission();
        setPermission(answer);
        if (answer === "granted") toast.success("You will be told about each solve, even in another tab.");
      }}
    >
      <Bell aria-hidden /> Notify me of solves
    </Button>
  );
}

/**
 * While the match runs: looks for new solves on Codeforces, reports them to the
 * server, then reads the match back. The browser asks Codeforces, not the
 * server, which spreads the requests over the players' own addresses.
 */
function usePolling(match: Match, running: boolean, onChange: (match: Match) => void) {
  const latest = useRef(match);
  useEffect(() => {
    latest.current = match;
  }, [match]);

  const poll = useCallback(async () => {
    const current = latest.current;
    const start = new Date(current.startTime).getTime();
    const done = new Set(solvesOf(current).map((s) => `${s.problem.contestId}-${s.problem.index}`));
    const wanted = new Set(
      boardOf(current)
        .map((p) => `${p.contestId}-${p.index}`)
        .filter((key) => !done.has(key))
    );

    for (const handle of current.teams.flatMap((t) => t.members)) {
      try {
        const res = await axios.get("https://codeforces.com/api/user.status", { params: { handle, from: 1, count: 20 } });
        for (const sub of res.data.result ?? []) {
          const key = `${sub.problem?.contestId}-${sub.problem?.index}`;
          if (sub.verdict !== "OK" || !wanted.has(key) || sub.creationTimeSeconds * 1000 < start) continue;
          await apiClient.post(`/api/compete/matches/${current.id}/report-solve`, {
            handle,
            contestId: sub.problem.contestId,
            index: sub.problem.index,
            creationTimeSeconds: sub.creationTimeSeconds,
          });
        }
      } catch (err) {
        console.warn(`Could not check ${handle} on Codeforces`, err);
      }
      await new Promise((r) => setTimeout(r, CODEFORCES_GAP_MS));
    }

    const next = await fetchMatch(current.id);
    for (const solve of solvesOf(next).slice(current.solveLog?.length ?? 0)) {
      notify(`${solve.handle} solved ${solve.problem.name ?? `${solve.problem.contestId}${solve.problem.index}`}`);
    }
    onChange(next);
  }, [onChange]);

  useEffect(() => {
    if (!running) return;
    let stopped = false;
    let timer: number;
    // Each round starts after the last one finished, so slow answers never pile up.
    const round = async () => {
      await poll().catch((err) => console.warn("Could not update the match:", err));
      if (!stopped) timer = window.setTimeout(round, POLL_MS);
    };
    timer = window.setTimeout(round, POLL_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [running, poll]);
}
