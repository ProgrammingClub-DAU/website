"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, ListOrdered, PencilLine, Plus, RefreshCw, Trash2 } from "lucide-react";

import { AdminBody, AdminHeader, FormSheet, RowMenu, useConfirm, usePaging } from "@/components/admin/ui";
import { SpotlightList } from "@/components/effects/spotlight";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { useArrival } from "@/hooks/use-arrival";
import { apiErrorMessage } from "@/lib/api-error";
import { contestService } from "@/lib/services/contests";
import { seasonService } from "@/lib/services/seasons";
import { cn, formatDay, formatServerTimestamp, timeAgo } from "@/lib/utils";
import type { ClubContestKind, ClubContestSummaryDto, SeasonDto } from "@/types/api";

/** Codeforces numbers every gym, mashup and group contest from this id up. */
const GYM_ID_FLOOR = 100000;

const KINDS: Record<ClubContestKind, string> = {
  OFFICIAL: "Official round",
  GYM: "Gym",
  MASHUP: "Mashup",
  GROUP: "Group round",
};

export function ContestsManager() {
  const router = useRouter();
  const [contests, setContests] = useState<ClubContestSummaryDto[] | null>(null);
  const [seasons, setSeasons] = useState<SeasonDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"rounds" | "seasons">("rounds");
  const [adding, setAdding] = useState(false);
  const [editingSeason, setEditingSeason] = useState<SeasonDto | "new" | null>(null);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  useArrival("new", () => setAdding(true));

  const load = useCallback(async () => {
    try {
      const [rounds, all] = await Promise.all([contestService.list(), seasonService.list()]);
      setContests(rounds);
      setSeasons(all);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Reload the page to try again."));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const sync = async (contest: ClubContestSummaryDto) => {
    setSyncingId(contest.id);
    try {
      await contestService.sync(contest.id);
      await load();
      toast.success(`The ranklist of ${contest.name} is up to date.`);
    } catch (err) {
      toast.error(apiErrorMessage(err, `Could not read ${contest.name} from Codeforces.`));
    } finally {
      setSyncingId(null);
    }
  };

  const removeContest = (contest: ClubContestSummaryDto) =>
    confirm({
      title: `Remove ${contest.name}?`,
      description: "Its ranklist and upsolving leave the site. The contest on Codeforces is not touched, so you can add it again.",
      confirmLabel: "Remove round",
      failure: "Could not remove the round.",
      run: async () => {
        await contestService.remove(contest.id);
        setContests((list) => list?.filter((c) => c.id !== contest.id) ?? null);
        toast.success(`${contest.name} was removed.`);
      },
    });

  const removeSeason = (season: SeasonDto) =>
    confirm({
      title: `Delete the season ${season.name}?`,
      description: "Its standings go. The rounds in it stay, without a season.",
      confirmLabel: "Delete season",
      failure: "Could not delete the season.",
      run: async () => {
        await seasonService.remove(season.id);
        toast.success(`${season.name} was deleted.`);
        await load();
      },
    });

  const { shown, pager } = usePaging(contests ?? [], 15, view);
  const listClass = "divide-y divide-hairline rounded-panel border border-border bg-surface/92";

  return (
    <>
      <AdminHeader
        tab="contests"
        actions={
          <>
            <Button variant="outline" onClick={() => setEditingSeason("new")}>
              New season
            </Button>
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden /> Add a round
            </Button>
          </>
        }
      />
      <AdminBody>
        <Segmented
          label="What to show"
          value={view}
          onChange={setView}
          options={[
            { value: "rounds", label: "Rounds", count: contests?.length },
            { value: "seasons", label: "Seasons", count: contests ? seasons.length : undefined },
          ]}
        />

        {error ? (
          <Notice tone="error" title="The contests could not be loaded">
            {error}
          </Notice>
        ) : !contests ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : view === "rounds" ? (
          contests.length === 0 ? (
            <Notice title="No club rounds yet" action={<Button onClick={() => setAdding(true)}>Add a round</Button>}>
              Add a Codeforces contest, gym or mashup, and its ranklist among club members appears on the site.
            </Notice>
          ) : (
            <SpotlightList className={listClass}>
              {shown.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-2.5 px-4 py-3.5 transition-colors hover:bg-surface-2/50">
                  <div className="min-w-0 flex-1 basis-64">
                    <Link href={`/contests/${c.id}`} className="text-sm font-semibold underline-offset-4 hover:underline">
                      {c.name}
                    </Link>
                    <p className="mt-0.5 text-meta text-fg-muted">
                      {formatServerTimestamp(c.startsAt, { day: "numeric", month: "short", year: "numeric" })}, {c.participantCount}{" "}
                      {c.participantCount === 1 ? "member" : "members"} took part
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill>{KINDS[c.kind]}</Pill>
                    {c.seasonName && <Pill tone="primary">{c.seasonName}</Pill>}
                  </div>
                  <p className="w-36 text-meta text-fg-muted">{c.lastSyncedAt ? `Read ${timeAgo(c.lastSyncedAt)}` : "Not read yet"}</p>
                  <div className="ml-auto flex items-center gap-1.5">
                    <Button variant="outline" size="sm" disabled={syncingId !== null} onClick={() => sync(c)}>
                      <RefreshCw className={cn(syncingId === c.id && "animate-spin")} aria-hidden />
                      {syncingId === c.id ? "Reading…" : "Sync"}
                    </Button>
                    <RowMenu
                      label={`More for ${c.name}`}
                      actions={[
                        { label: "Open the ranklist", icon: ListOrdered, onSelect: () => router.push(`/contests/${c.id}`) },
                        c.url !== undefined && { label: "Open on Codeforces", icon: ExternalLink, onSelect: () => window.open(c.url, "_blank", "noopener,noreferrer") },
                        { label: "Remove", icon: Trash2, danger: true, onSelect: () => removeContest(c) },
                      ]}
                    />
                  </div>
                </li>
              ))}
            </SpotlightList>
          )
        ) : seasons.length === 0 ? (
          <Notice title="No seasons yet" action={<Button onClick={() => setEditingSeason("new")}>New season</Button>}>
            A season adds up the points from its rounds into one championship table.
          </Notice>
        ) : (
          <SpotlightList className={listClass}>
            {seasons.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-2.5 px-4 py-3.5 transition-colors hover:bg-surface-2/50">
                <div className="min-w-0 flex-1 basis-64">
                  <Link href={`/contests/seasons/${s.id}`} className="text-sm font-semibold underline-offset-4 hover:underline">
                    {s.name}
                  </Link>
                  <p className="mt-0.5 text-meta text-fg-muted">
                    {formatDay(s.startsOn)} to {formatDay(s.endsOn)}
                  </p>
                </div>
                <p className="text-meta text-fg-muted">
                  {s.countBest === null ? "Every round counts" : `Best ${s.countBest} rounds count`}
                  {s.contestCount !== undefined && `, ${s.contestCount} so far`}
                </p>
                <RowMenu
                  label={`More for ${s.name}`}
                  actions={[
                    { label: "Open the standings", icon: ListOrdered, onSelect: () => router.push(`/contests/seasons/${s.id}`) },
                    { label: "Edit", icon: PencilLine, onSelect: () => setEditingSeason(s) },
                    { label: "Delete", icon: Trash2, danger: true, onSelect: () => removeSeason(s) },
                  ]}
                />
              </li>
            ))}
          </SpotlightList>
        )}
        {view === "rounds" && pager}
      </AdminBody>

      {adding && (
        <RoundSheet
          seasons={seasons}
          onClose={() => setAdding(false)}
          onSaved={async (name) => {
            setAdding(false);
            setView("rounds");
            toast.success(`${name} was added.`);
            await load();
          }}
        />
      )}
      {editingSeason && (
        <SeasonSheet
          key={editingSeason === "new" ? "new" : editingSeason.id}
          season={editingSeason === "new" ? null : editingSeason}
          onClose={() => setEditingSeason(null)}
          onSaved={async (name) => {
            setEditingSeason(null);
            setView("seasons");
            toast.success(`${name} was saved.`);
            await load();
          }}
        />
      )}
      {confirmDialog}
    </>
  );
}

/**
 * What a pasted link or bare id says: codeforces.com/contest/1843,
 * codeforces.com/gym/724781, codeforces.com/group/<code>/contest/123456, 1843.
 * The backend refuses a kind that does not match the id, so it is worked out here.
 */
function readContest(text: string, kind: ClubContestKind): { id: number | null; kind: ClubContestKind } {
  const link = text.match(/codeforces\.com\/(group\/[^/]+\/contest|gym|contest)\/(\d+)/i);
  const digits = link ? link[2] : text.trim();
  if (!/^\d+$/.test(digits) || Number(digits) <= 0) return { id: null, kind };
  const id = Number(digits);
  if (link?.[1].toLowerCase().startsWith("group")) return { id, kind: "GROUP" };
  if (id < GYM_ID_FLOOR) return { id, kind: "OFFICIAL" };
  return { id, kind: kind === "OFFICIAL" ? "GYM" : kind };
}

function RoundSheet({ seasons, onClose, onSaved }: { seasons: SeasonDto[]; onClose: () => void; onSaved: (name: string) => void | Promise<void> }) {
  const [text, setText] = useState("");
  const [kind, setKind] = useState<ClubContestKind>("OFFICIAL");
  const [seasonId, setSeasonId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { id } = readContest(text, kind);

  const save = async () => {
    if (id === null) {
      setError("That is not a contest link or number. Copy the address of the contest from Codeforces.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const added = await contestService.create({ cfContestId: id, kind, seasonId: seasonId ? Number(seasonId) : null });
      await onSaved(added.name);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not add the round. Check the link."));
      setBusy(false);
    }
  };

  return (
    <FormSheet
      open
      title="Add a club round"
      description="Its name, times and ranklist are read from Codeforces, which can take a minute."
      dirty={text !== ""}
      busy={busy}
      error={error}
      submitLabel="Add round"
      onClose={onClose}
      onSubmit={save}
    >
      <Field label="Contest link or number" required>
        <Input
          required
          autoFocus
          placeholder="https://codeforces.com/gym/724781"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setKind(readContest(e.target.value, kind).kind);
          }}
        />
      </Field>
      <Field
        label="Kind"
        required
        hint={
          id !== null && id >= GYM_ID_FLOOR
            ? "Read with the club's Codeforces API key. For a private gym, that account must be one of its managers."
            : "Worked out from the link. Change it only if this is a mashup."
        }
      >
        <Select value={kind} onChange={(e) => setKind(e.target.value as ClubContestKind)}>
          {(Object.keys(KINDS) as ClubContestKind[]).map((k) => (
            <option key={k} value={k}>
              {KINDS[k]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Season" hint="Its points then count in that season's championship.">
        <Select value={seasonId} onChange={(e) => setSeasonId(e.target.value)}>
          <option value="">Not in a season</option>
          {seasons.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>
    </FormSheet>
  );
}

function SeasonSheet({ season, onClose, onSaved }: { season: SeasonDto | null; onClose: () => void; onSaved: (name: string) => void | Promise<void> }) {
  const [initial] = useState({
    name: season?.name ?? "",
    startsOn: season?.startsOn ?? "",
    endsOn: season?.endsOn ?? "",
    countBest: season?.countBest?.toString() ?? "",
  });
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (form.endsOn < form.startsOn) {
      setError("The season ends before it starts.");
      return;
    }
    setBusy(true);
    setError(null);
    const payload = {
      name: form.name.trim(),
      startsOn: form.startsOn,
      endsOn: form.endsOn,
      countBest: form.countBest ? Number(form.countBest) : null,
    };
    try {
      if (season) await seasonService.update(season.id, payload);
      else await seasonService.create(payload);
      await onSaved(payload.name);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save the season."));
      setBusy(false);
    }
  };

  return (
    <FormSheet
      open
      title={season ? "Edit season" : "New season"}
      description="Points from its rounds add up to one championship table."
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      busy={busy}
      error={error}
      submitLabel={season ? "Save changes" : "Create season"}
      onClose={onClose}
      onSubmit={save}
    >
      <Field label="Name" required>
        <Input required autoFocus maxLength={100} placeholder="Autumn 2026" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Starts" required>
          <Input required type="date" value={form.startsOn} onChange={(e) => setForm({ ...form, startsOn: e.target.value })} />
        </Field>
        <Field label="Ends" required>
          <Input required type="date" value={form.endsOn} onChange={(e) => setForm({ ...form, endsOn: e.target.value })} />
        </Field>
      </div>
      <Field label="Rounds that count" hint="Each member's best rounds, up to this many. Leave empty to count them all.">
        <Input type="number" min={1} inputMode="numeric" value={form.countBest} onChange={(e) => setForm({ ...form, countBest: e.target.value })} />
      </Field>
    </FormSheet>
  );
}
