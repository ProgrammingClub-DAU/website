import { Pill, type Tone } from "@/components/ui/pill";
import { getClubRoleLabel } from "@/lib/club-roles";
import type { ClubRole } from "@/types/api";

/** The committee stands out; past and ordinary members stay quiet. */
const TONES: Partial<Record<ClubRole, Tone>> = {
  CONVENOR: "warn",
  DEPUTY_CONVENOR: "warn",
  CORE: "primary",
  ASSOCIATE_CORE: "primary",
  BATCH_REPRESENTATIVE: "info",
};

export function ClubRoleBadge({ clubRole, className }: { clubRole: ClubRole | null; className?: string }) {
  return (
    <Pill tone={(clubRole && TONES[clubRole]) || "neutral"} className={className}>
      {clubRole ? getClubRoleLabel(clubRole) : "Member"}
    </Pill>
  );
}
