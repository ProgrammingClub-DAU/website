"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { dashboardService } from "@/lib/services/dashboard";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import type { Profile } from "@/types/api";

type SetupFields = Pick<
  Profile,
  "codeforcesHandle" | "leetcodeHandle" | "academicYear" | "codeforcesHandleInvalid" | "leetcodeHandleInvalid"
>;

/**
 * What stops a member from showing up properly, in their own words.
 *
 * These used to fail silently: a handle that does not exist gave no rating, solves
 * or ranklist row, and a missing year left the member out of the year-wise prizes,
 * with nothing on screen to say why.
 */
export function setupIssues(p: SetupFields): string[] {
  const issues: string[] = [];
  if (!p.codeforcesHandle?.trim()) {
    issues.push("Add your Codeforces handle to appear on the leaderboards and contest ranklists.");
  } else if (p.codeforcesHandleInvalid) {
    issues.push(
      `Codeforces can't find the handle "${p.codeforcesHandle}". Check the spelling, or update it if you renamed your account.`
    );
  }
  if (p.leetcodeHandle?.trim() && p.leetcodeHandleInvalid) {
    issues.push(`LeetCode can't find the username "${p.leetcodeHandle}". Check the spelling.`);
  }
  if (!p.academicYear) {
    issues.push("Set your academic year. Without it you are not counted for the 1st-year or 2nd-year-onwards prizes.");
  }
  return issues;
}

interface ProfileSetupNoticeProps {
  profile: SetupFields;
  /** Opens the profile editor in place; without it the notice links to the profile page. */
  onFix?: () => void;
  className?: string;
}

/** The notice itself, for a profile already loaded. Renders nothing when all is well. */
export function ProfileSetupNotice({ profile, onFix, className }: ProfileSetupNoticeProps) {
  const issues = setupIssues(profile);
  if (issues.length === 0) return null;

  return (
    <div
      role="status"
      className={cn(
        "flex flex-col gap-3 rounded-panel border border-warn/40 bg-warn/8 p-4 text-sm sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div>
        <p className="font-semibold">Your profile needs attention</p>
        <ul className="mt-1 space-y-0.5 text-fg-muted">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      </div>
      {onFix ? (
        <Button variant="outline" size="sm" onClick={onFix}>
          Fix it now
        </Button>
      ) : (
        <Button asChild variant="outline" size="sm">
          <Link href="/profile">Open your profile</Link>
        </Button>
      )}
    </div>
  );
}

/**
 * The notice for the signed-in member, wherever they are. Loads their own profile;
 * shows nothing when signed out, while loading, or when there is nothing to fix.
 */
export function MyProfileSetupNotice({ className }: { className?: string }) {
  const { isAuthenticated } = useAuthStore();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    let ignore = false;
    dashboardService
      .getProfile()
      .then((p) => {
        if (!ignore) setProfile(p);
      })
      .catch(() => {
        // A notice is a nicety; a failed load just means no notice.
      });
    return () => {
      ignore = true;
    };
  }, [isAuthenticated]);

  if (!isAuthenticated || !profile) return null;
  return <ProfileSetupNotice profile={profile} className={className} />;
}
