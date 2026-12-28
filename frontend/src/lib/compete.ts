/**
 * The rules of a bingo match, as plain functions over what the server returns.
 *
 * Who owns a square, who has won and what the log says are all worked out from
 * the match itself, so a page opened halfway through shows the same board as one
 * that has been open from the start.
 */

import type { Match, ProblemCell, SolveEntry, Team } from "@/components/compete/types";

/**
 * Team colours. Eight that stay apart from each other, each with text that reads
 * on it. The names are what the server stores.
 */
export const TEAM_COLORS = {
  red: { label: "Red", fill: "#c4303c", text: "#ffffff" },
  blue: { label: "Blue", fill: "#2a5bd0", text: "#ffffff" },
  green: { label: "Green", fill: "#1b7a3e", text: "#ffffff" },
  yellow: { label: "Yellow", fill: "#f0c22e", text: "#1a1400" },
  purple: { label: "Purple", fill: "#7b3fb5", text: "#ffffff" },
  orange: { label: "Orange", fill: "#ff9440", text: "#1f0d00" },
  teal: { label: "Teal", fill: "#12777d", text: "#ffffff" },
  pink: { label: "Pink", fill: "#f59ac4", text: "#2b0717" },
} as const;

export type TeamColor = keyof typeof TEAM_COLORS;

export function teamStyle(color: string): { background: string; color: string } {
  const team = TEAM_COLORS[color.toLowerCase() as TeamColor];
  return team ? { background: team.fill, color: team.text } : { background: "var(--surface-3)", color: "var(--foreground)" };
}

const problemKey = (p: { contestId: number; index: string }) => `${p.contestId}-${p.index}`;

/** The problems on the board now, in board order. Replaced ones are left out. */
export function boardOf(match: Match): ProblemCell[] {
  const byPosition = new Map<number, ProblemCell>();
  for (const problem of match.problems ?? []) {
    if (problem.active !== false && !byPosition.has(problem.position)) byPosition.set(problem.position, problem);
  }
  return [...byPosition.values()].sort((a, b) => a.position - b.position);
}

/** The log names a team by its colour; older matches may use its name. */
export function teamOf(match: Match, identifier: string): Team | undefined {
  const id = identifier.toLowerCase();
  return match.teams.find((t) => t.color.toLowerCase() === id || t.name.toLowerCase() === id);
}

export interface Owner {
  /** The team's colour. */
  team: string;
  handle: string;
}

/** Who holds each square: whoever solved its problem last. */
export function ownersOf(match: Match): Map<number, Owner> {
  const positions = new Map((match.problems ?? []).map((p) => [problemKey(p), p.position]));
  const owners = new Map<number, Owner>();
  for (const solve of solvesOf(match)) {
    const position = solve.problem.position ?? positions.get(problemKey(solve.problem));
    if (position === undefined) continue;
    owners.set(position, { team: teamOf(match, solve.team)?.color ?? solve.team, handle: solve.handle });
  }
  return owners;
}

/** The solves, oldest first. */
export function solvesOf(match: Match): SolveEntry[] {
  return [...(match.solveLog ?? [])].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

export interface Win {
  team: string;
  line: string;
  positions: number[];
}

/** The first full row, column or diagonal held by one team. */
export function winOf(owners: Map<number, Owner>, size: number): Win | null {
  const range = Array.from({ length: size }, (_, i) => i);
  const lines = [
    ...range.map((r) => ({ line: "a row", positions: range.map((c) => r * size + c) })),
    ...range.map((c) => ({ line: "a column", positions: range.map((r) => r * size + c) })),
    { line: "a diagonal", positions: range.map((i) => i * size + i) },
    { line: "a diagonal", positions: range.map((i) => i * size + (size - 1 - i)) },
  ];
  for (const { line, positions } of lines) {
    const team = owners.get(positions[0])?.team;
    if (team && positions.every((p) => owners.get(p)?.team === team)) return { team, line, positions };
  }
  return null;
}

/** 3725000 -> "1:02:05". */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}
