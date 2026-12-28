"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ShieldCheck, ShieldOff, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";

import { AdminBody, AdminHeader, RowMenu, SearchInput, useConfirm, usePaging } from "@/components/admin/ui";
import { Avatar } from "@/components/ui/avatar";
import { Select } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import apiClient from "@/lib/axios";
import { rankColor, ratingToRank } from "@/lib/cf-ranks";
import { CLUB_ROLE_LABELS, getClubRoleLabel } from "@/lib/club-roles";
import { cn } from "@/lib/utils";
import { useAuthStore, type ApiResponse } from "@/store/auth";
import { ACADEMIC_YEAR_LABELS, CLUB_HIERARCHY, type AcademicYear, type ClubRole } from "@/types/api";

/**
 * One row of GET /api/users/all, which returns UserResponseDto. Not UserLookup:
 * that calls the Codeforces rating cfRating, and has no site role.
 */
interface AdminMember {
  id: number;
  name: string;
  email: string;
  avatarUrl: string | null;
  phoneNumber: string | null;
  codeforcesHandle: string | null;
  rating: number | null;
  leetcodeHandle: string | null;
  leetcodeRating: number | null;
  clubRole: ClubRole | null;
  batchYear: number | null;
  academicYear: AcademicYear | null;
  profileComplete: boolean;
  role: string;
}

type Show = "all" | "committee" | "admins" | "incomplete";
type Sort = "name" | "newest" | "rating" | "post";

const ROLES = Object.keys(CLUB_ROLE_LABELS) as ClubRole[];
const inCommittee = (m: AdminMember) => m.clubRole !== null && CLUB_HIERARCHY.includes(m.clubRole);
const isAdmin = (m: AdminMember) => m.role === "ROLE_ADMIN";

const FILTERS: Record<Show, (m: AdminMember) => boolean> = {
  all: () => true,
  committee: inCommittee,
  admins: isAdmin,
  incomplete: (m) => !m.profileComplete,
};

const SORTS: Record<Sort, (a: AdminMember, b: AdminMember) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  newest: (a, b) => b.id - a.id,
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  post: (a, b) => ROLES.indexOf(a.clubRole ?? "STUDENT") - ROLES.indexOf(b.clubRole ?? "STUDENT") || a.name.localeCompare(b.name),
};

const COLUMNS = "lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1.5fr)_minmax(0,1fr)_14.5rem_4rem_2.25rem]";

export function MembersTab() {
  const router = useRouter();
  const me = useAuthStore((s) => s.user?.id);
  const [members, setMembers] = useState<AdminMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [savingId, setSavingId] = useState<number | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    let ignore = false;
    apiClient
      .get<ApiResponse<AdminMember[]>>("/api/users/all")
      .then((res) => !ignore && setMembers(res.data.data ?? []))
      .catch((err) => !ignore && setError(apiErrorMessage(err, "Reload the page to try again.")));
    return () => {
      ignore = true;
    };
  }, []);

  const patch = (id: number, change: Partial<AdminMember>) =>
    setMembers((list) => list?.map((m) => (m.id === id ? { ...m, ...change } : m)) ?? null);

  const changePost = async (member: AdminMember, clubRole: ClubRole) => {
    setSavingId(member.id);
    try {
      await apiClient.put(`/api/users/${member.id}/club-role`, { clubRole });
      patch(member.id, { clubRole });
      toast.success(`${member.name} is now ${getClubRoleLabel(clubRole)}.`);
    } catch (err) {
      toast.error(apiErrorMessage(err, `Could not change ${member.name}'s post.`));
    } finally {
      setSavingId(null);
    }
  };

  const changeAccess = (member: AdminMember) => {
    const giving = !isAdmin(member);
    confirm({
      title: giving ? `Give ${member.name} admin access?` : `Remove ${member.name}'s admin access?`,
      description: giving
        ? "They will be able to do everything you can here, including deleting accounts and changing who is an admin."
        : "They keep their account and their post in the club, and lose this part of the site.",
      confirmLabel: giving ? "Give access" : "Remove access",
      danger: !giving,
      failure: "Could not change their access.",
      run: async () => {
        const role = giving ? "ROLE_ADMIN" : "ROLE_USER";
        await apiClient.put(`/api/users/${member.id}/role`, { role });
        patch(member.id, { role });
        toast.success(giving ? `${member.name} is now an admin.` : `${member.name} is no longer an admin.`);
      },
    });
  };

  const remove = (member: AdminMember) =>
    confirm({
      title: `Delete ${member.name}'s account?`,
      description: `This removes ${member.email} and everything recorded for them. It cannot be undone.`,
      confirmText: member.name,
      confirmLabel: "Delete account",
      failure: "Could not delete the account.",
      run: async () => {
        await apiClient.delete(`/api/users/${member.id}`);
        setMembers((list) => list?.filter((m) => m.id !== member.id) ?? null);
        toast.success(`${member.name}'s account was deleted.`);
      },
    });

  const matching = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (members ?? [])
      .filter(FILTERS[show])
      .filter((m) => !q || String(m.id) === q || [m.name, m.email, m.codeforcesHandle, m.leetcodeHandle].some((v) => v?.toLowerCase().includes(q)))
      .sort(SORTS[sort]);
  }, [members, search, show, sort]);
  const { shown, pager } = usePaging(matching, 25, `${search}|${show}|${sort}`);
  const count = (key: Show) => members?.filter(FILTERS[key]).length;

  return (
    <>
      <AdminHeader tab="members" />
      <AdminBody>
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput value={search} onChange={setSearch} label="Name, email or handle" />
          <Segmented
            label="Which members"
            value={show}
            onChange={setShow}
            options={[
              { value: "all", label: "Everyone", count: count("all") },
              { value: "committee", label: "Committee", count: count("committee") },
              { value: "admins", label: "Admins", count: count("admins") },
              { value: "incomplete", label: "Profile unfinished", count: count("incomplete") },
            ]}
          />
          <Select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="w-auto sm:ml-auto">
            <option value="name">Name, A to Z</option>
            <option value="newest">Newest first</option>
            <option value="rating">Highest rated first</option>
            <option value="post">By post</option>
          </Select>
        </div>

        {error ? (
          <Notice tone="error" title="The members could not be loaded">
            {error}
          </Notice>
        ) : !members ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : matching.length === 0 ? (
          <Notice title="Nobody matches">Try part of a name, an email, or a Codeforces handle.</Notice>
        ) : (
          <div className="rounded-panel border border-border bg-surface">
            <div aria-hidden className={cn("hidden gap-4 border-b border-border px-4 py-2.5 text-meta font-semibold text-fg-muted lg:grid", COLUMNS)}>
              <span>Member</span>
              <span>Handles</span>
              <span>Year</span>
              <span>Post</span>
              <span>Access</span>
            </div>
            <ul>
              {shown.map((m) => (
                <li
                  key={m.id}
                  className={cn(
                    "relative grid gap-x-4 gap-y-3 border-hairline px-4 py-3.5 transition-colors not-first:border-t hover:bg-surface-2/60 lg:items-center lg:py-2.5",
                    COLUMNS
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3 pr-10 lg:pr-0">
                    <Avatar src={m.avatarUrl} name={m.name} size={36} />
                    <div className="min-w-0">
                      <Link href={`/profile/${m.id}`} prefetch={false} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">
                        {m.name}
                      </Link>
                      <p className="truncate text-meta text-fg-muted">{m.email}</p>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-wrap gap-x-4 text-meta lg:block">
                    <Handle site="Codeforces" handle={m.codeforcesHandle} rating={m.rating} color={rankColor(ratingToRank(m.rating))} />
                    <Handle site="LeetCode" handle={m.leetcodeHandle} rating={m.leetcodeRating} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta lg:block">
                    <p>{m.academicYear ? ACADEMIC_YEAR_LABELS[m.academicYear] : <span className="text-warn">Year not set</span>}</p>
                    <p className="text-fg-muted">
                      {m.batchYear && `Batch ${m.batchYear}`}
                      {!m.phoneNumber && <span className="text-warn">{m.batchYear && ", "}no phone</span>}
                    </p>
                  </div>
                  <Select
                    aria-label={`${m.name}'s post`}
                    value={m.clubRole ?? "STUDENT"}
                    disabled={savingId === m.id}
                    onChange={(e) => changePost(m, e.target.value as ClubRole)}
                    className={cn("h-9 text-meta", inCommittee(m) && "font-semibold")}
                  >
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {CLUB_ROLE_LABELS[role]}
                      </option>
                    ))}
                  </Select>
                  <div className={cn(!isAdmin(m) && "hidden lg:block")}>{isAdmin(m) && <Pill tone="primary">Admin</Pill>}</div>
                  <div className="absolute top-3 right-2 lg:static">
                    <RowMenu
                      label={`More for ${m.name}`}
                      actions={[
                        { label: "See their profile", icon: UserRound, onSelect: () => router.push(`/profile/${m.id}`) },
                        {
                          label: isAdmin(m) ? "Remove admin access" : "Give admin access",
                          icon: isAdmin(m) ? ShieldOff : ShieldCheck,
                          disabled: m.id === me,
                          onSelect: () => changeAccess(m),
                        },
                        { label: "Delete account", icon: Trash2, danger: true, disabled: m.id === me, onSelect: () => remove(m) },
                      ]}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {pager}
      </AdminBody>
      {confirmDialog}
    </>
  );
}

function Handle({ site, handle, rating, color }: { site: string; handle: string | null; rating: number | null; color?: string }) {
  if (!handle) return <p className="text-fg-subtle">No {site}</p>;
  return (
    <p className="truncate">
      <span className="sr-only">{site}: </span>
      <span className="font-medium">{handle}</span>
      {rating !== null && (
        <span className="ml-1.5 font-semibold tabular-nums" style={{ color }}>
          {rating}
        </span>
      )}
    </p>
  );
}
