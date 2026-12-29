import {
  Award,
  CalendarDays,
  FileText,
  Images,
  LayoutDashboard,
  RefreshCw,
  Swords,
  Target,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { AlgorithmKey } from "@/lib/algorithms";
import type { Hue } from "@/lib/hues";

export type AdminTab =
  | "overview"
  | "members"
  | "cpGroup"
  | "events"
  | "contests"
  | "awards"
  | "blogs"
  | "galleries"
  | "hallOfFame"
  | "sync";

export interface AdminSection {
  id: AdminTab;
  label: string;
  description: string;
  icon: LucideIcon;
  /** What runs behind the section's header. */
  algorithm: AlgorithmKey;
  /** The same as on the public side, where there is one. */
  hue: Hue;
}

export const ADMIN_GROUPS: { label: string | null; sections: AdminSection[] }[] = [
  {
    label: null,
    sections: [
      { id: "overview", hue: "blue", label: "Overview", description: "What needs you, and what is coming up", icon: LayoutDashboard, algorithm: "life" },
    ],
  },
  {
    label: "People",
    sections: [
      { id: "members", hue: "teal", label: "Members", description: "Club posts, admin access and accounts", icon: Users, algorithm: "percolation" },
      { id: "cpGroup", hue: "green", label: "CP Practice", description: "How each student in the practice group is doing", icon: Target, algorithm: "bfs" },
    ],
  },
  {
    label: "Activities",
    sections: [
      { id: "events", hue: "orange", label: "Events", description: "Plan events, take attendance and record winners", icon: CalendarDays, algorithm: "intervals" },
      { id: "contests", hue: "violet", label: "Contests", description: "Club rounds from Codeforces, and championship seasons", icon: Swords, algorithm: "sieve" },
      { id: "awards", hue: "gold", label: "Weekly awards", description: "Coder of the week, most solved, biggest rating jump", icon: Award, algorithm: "heapsort" },
    ],
  },
  {
    label: "Content",
    sections: [
      { id: "blogs", hue: "pink", label: "Blog reviews", description: "Posts from members, waiting to be published", icon: FileText, algorithm: "rule30" },
      { id: "galleries", hue: "orange", label: "Galleries", description: "Photos from events, and of each batch", icon: Images, algorithm: "flood" },
      { id: "hallOfFame", hue: "gold", label: "Hall of Fame", description: "Results and milestones, newest first", icon: Trophy, algorithm: "pascal" },
    ],
  },
  {
    label: "Site",
    sections: [
      { id: "sync", hue: "blue", label: "Sync", description: "The jobs that read Codeforces, LeetCode and contest calendars", icon: RefreshCw, algorithm: "race" },
    ],
  },
];

export const ADMIN_SECTIONS = ADMIN_GROUPS.flatMap((g) => g.sections);

export function adminSection(id: AdminTab): AdminSection {
  return ADMIN_SECTIONS.find((s) => s.id === id)!;
}

/** For opening a section from ?tab= in the URL. Anything else is the overview. */
export function toAdminTab(value: string | null): AdminTab {
  return ADMIN_SECTIONS.find((s) => s.id === value)?.id ?? "overview";
}

export function adminHref(tab: AdminTab, params?: Record<string, string>): string {
  const query = new URLSearchParams({ ...(tab !== "overview" && { tab }), ...params }).toString();
  return query ? `/admin?${query}` : "/admin";
}
