"use client";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { TEAM_COLORS, type TeamColor } from "@/lib/compete";
import { cn } from "@/lib/utils";

export interface TeamInput {
  name: string;
  color: TeamColor;
  /** Codeforces handles as typed, separated by spaces or commas. */
  handles: string;
}

const COLORS = Object.keys(TEAM_COLORS) as TeamColor[];
/** One team per colour. */
export const MAX_TEAMS = COLORS.length;

export function parseHandles(handles: string): string[] {
  return handles.split(/[\s,;]+/).filter(Boolean);
}

export function newTeam(teams: TeamInput[], handles = ""): TeamInput {
  const color = COLORS.find((c) => !teams.some((t) => t.color === c)) ?? COLORS[0];
  return { name: TEAM_COLORS[color].label, color, handles };
}

export function TeamsForm({ teams, onChange }: { teams: TeamInput[]; onChange: (teams: TeamInput[]) => void }) {
  const update = (index: number, changes: Partial<TeamInput>) =>
    onChange(teams.map((team, i) => (i === index ? { ...team, ...changes } : team)));

  return (
    <div className="space-y-4">
      {teams.map((team, i) => (
        <fieldset key={i} className="rounded-panel border border-border p-5">
          <legend className="sr-only">Team {i + 1}</legend>
          <div className="mb-4 flex items-center justify-between gap-4">
            <div role="radiogroup" aria-label={`Colour of team ${i + 1}`} className="flex flex-wrap gap-1">
              {COLORS.map((color) => {
                const taken = teams.some((t, j) => j !== i && t.color === color);
                const picked = team.color === color;
                return (
                  <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={picked}
                    aria-label={TEAM_COLORS[color].label}
                    title={taken ? `${TEAM_COLORS[color].label} is taken` : TEAM_COLORS[color].label}
                    disabled={taken}
                    onClick={() =>
                      // The name follows the colour until someone types their own.
                      update(i, { color, ...(team.name === TEAM_COLORS[team.color].label && { name: TEAM_COLORS[color].label }) })
                    }
                    className={cn(
                      "size-7 rounded-full border-3 border-background outline-2 outline-offset-0 disabled:opacity-20",
                      picked ? "outline-foreground" : "outline-transparent"
                    )}
                    style={{ background: TEAM_COLORS[color].fill }}
                  />
                );
              })}
            </div>
            {teams.length > 2 && (
              <Button type="button" variant="ghost" size="xs" onClick={() => onChange(teams.filter((_, j) => j !== i))}>
                Remove
              </Button>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <Field label="Team name" required>
              <Input value={team.name} onChange={(e) => update(i, { name: e.target.value })} maxLength={50} />
            </Field>
            <Field label="Codeforces handles" required hint="Separate players with spaces.">
              <Input
                value={team.handles}
                onChange={(e) => update(i, { handles: e.target.value })}
                autoCapitalize="none"
                spellCheck={false}
                autoComplete="off"
              />
            </Field>
          </div>
        </fieldset>
      ))}
      {teams.length < MAX_TEAMS && (
        <Button type="button" variant="outline" onClick={() => onChange([...teams, newTeam(teams)])}>
          <Plus aria-hidden /> Add a team
        </Button>
      )}
    </div>
  );
}
