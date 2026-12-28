"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";

import { Pill } from "@/components/ui/pill";
import { cpGroupService } from "@/lib/services/cp-group";
import type { CpGroupMyMembership } from "@/types/api";

/**
 * "CP Practice Group" on a member's own profile, when they are in it. Rendered for
 * the owner only: the group is private, so nobody else sees who is in it, and the
 * API only ever answers for the signed-in member.
 */
export function CpGroupBadge() {
  const [membership, setMembership] = useState<CpGroupMyMembership | null>(null);

  useEffect(() => {
    let ignore = false;
    cpGroupService
      .myMembership()
      .then((m) => {
        if (!ignore) setMembership(m);
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, []);

  if (!membership?.member) return null;

  return (
    <Pill tone="primary">
      CP Practice Group{membership.batchYear != null && ` ${membership.batchYear}`}
      <Lock aria-hidden />
      <span className="sr-only">Only you can see this</span>
    </Pill>
  );
}
