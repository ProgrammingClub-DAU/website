"use client";

import { useEffect, useMemo, useState } from "react";

import { FormSheet, SearchInput } from "@/components/admin/ui";
import { Avatar } from "@/components/ui/avatar";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import apiClient from "@/lib/axios";
import { cpGroupService } from "@/lib/services/cp-group";
import type { ApiResponse } from "@/store/auth";
import type { CpGroupMemberRow } from "@/types/api";

interface SiteUser {
  id: number;
  name: string;
  email: string;
  avatarUrl: string | null;
  codeforcesHandle: string | null;
  batchYear: number | null;
}

/** Adds students to a batch of the group. Somebody already in it moves to that batch. */
export function AddStudentsSheet({ members, batches, onClose, onAdded }: { members: CpGroupMemberRow[]; batches: number[]; onClose: () => void; onAdded: () => void }) {
  const [users, setUsers] = useState<SiteUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [groupBatch, setGroupBatch] = useState("");
  const [profileBatch, setProfileBatch] = useState("any");
  const [search, setSearch] = useState("");
  const [hideMembers, setHideMembers] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    apiClient
      .get<ApiResponse<SiteUser[]>>("/api/users/all")
      .then((res) => !ignore && setUsers(res.data.data))
      .catch((err) => !ignore && setError(apiErrorMessage(err, "Could not load the members.")));
    return () => {
      ignore = true;
    };
  }, []);

  const batchOf = useMemo(() => new Map(members.map((m) => [m.userId, m.batchYear])), [members]);
  const profileBatches = useMemo(() => [...new Set(users?.map((u) => u.batchYear).filter((y) => y != null))].sort(), [users]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (users ?? [])
      .filter((u) => !(hideMembers && batchOf.has(u.id)))
      .filter((u) => profileBatch === "any" || String(u.batchYear ?? "") === profileBatch)
      .filter((u) => !q || [u.name, u.email, u.codeforcesHandle].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users, search, hideMembers, batchOf, profileBatch]);
  const allSelected = visible.length > 0 && visible.every((u) => selected.has(u.id));

  const pick = (ids: number[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  const save = async () => {
    const year = Number(groupBatch);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      setError("Enter the group batch as a year, like 2029.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { added, moved } = await cpGroupService.add([...selected], year);
      toast.success(`${added} added to batch ${year}${moved ? `, and ${moved} moved to it` : ""}.`);
      onAdded();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not add the students."));
      setBusy(false);
    }
  };

  return (
    <FormSheet
      open
      title="Add students"
      description="Someone already in the group moves to the batch you choose."
      dirty={selected.size > 0}
      busy={busy}
      error={error}
      submitDisabled={selected.size === 0}
      submitLabel={selected.size === 0 ? "Pick students" : `Add ${selected.size} ${selected.size === 1 ? "student" : "students"}`}
      onClose={onClose}
      onSubmit={save}
    >
      <Field label="Group batch" required>
        <Input required inputMode="numeric" list="group-batches" placeholder="2029" value={groupBatch} onChange={(e) => setGroupBatch(e.target.value.replace(/\D/g, "").slice(0, 4))} className="w-36" />
      </Field>
      <datalist id="group-batches">
        {batches.map((year) => (
          <option key={year} value={year} />
        ))}
      </datalist>

      <div className="space-y-3 border-t border-hairline pt-5">
        <div className="flex flex-wrap gap-2">
          <SearchInput value={search} onChange={setSearch} label="Name, email or handle" className="flex-1 basis-52 sm:w-auto" />
          <Select aria-label="Batch on their profile" value={profileBatch} onChange={(e) => setProfileBatch(e.target.value)} className="w-auto">
            <option value="any">Any batch</option>
            {profileBatches.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-meta text-fg-muted">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={hideMembers} onChange={(e) => setHideMembers(e.target.checked)} />
            Hide those already in the group
          </label>
          <button type="button" onClick={() => pick(visible.map((u) => u.id), !allSelected)} className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline">
            {allSelected ? "Clear these" : `Pick all ${visible.length}`}
          </button>
        </div>
      </div>

      {!users ? (
        !error && <Skeleton className="h-64" />
      ) : visible.length === 0 ? (
        <p className="py-6 text-center text-sm text-fg-muted">Nobody matches.</p>
      ) : (
        <ul className="-mx-2">
          {visible.map((u) => (
            <li key={u.id} className="skip-offscreen">
              <label className="flex cursor-pointer items-center gap-3 rounded-control px-2 py-2 transition-colors hover:bg-surface-2 has-checked:bg-surface-2">
                <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={selected.has(u.id)} onChange={(e) => pick([u.id], e.target.checked)} />
                <Avatar src={u.avatarUrl} name={u.name} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{u.name}</span>
                  <span className="block truncate text-meta text-fg-muted">{u.email}</span>
                </span>
                <span className="shrink-0 text-right text-meta text-fg-muted tabular-nums">
                  {batchOf.has(u.id) ? <span className="font-semibold text-primary">In group, {batchOf.get(u.id)}</span> : u.batchYear}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </FormSheet>
  );
}
