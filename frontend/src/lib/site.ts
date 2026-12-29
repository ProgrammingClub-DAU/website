import type { Hue } from "@/lib/hues";

export const site = {
  name: "Programming Club",
  suffix: "@ DAU",
  fullName: "Programming Club @ DAU",
  university: "Dhirubhai Ambani University, Gandhinagar",
  tagline: "Competitive programming at Dhirubhai Ambani University, Gandhinagar.",
  github: "https://github.com/ProgrammingClub-DAU",
} as const;

export interface NavItem {
  href: string;
  label: string;
  /** One line on what is there, shown in the menu and in search. */
  description: string;
  /** What the whole section is coloured in. */
  hue: Hue;
}

/** In the bar on a wide screen: what members come back for. */
export const primaryNavItems: readonly NavItem[] = [
  { href: "/contests", hue: "violet", label: "Contests", description: "Club rounds, ranklists and upsolving" },
  { href: "/practice", hue: "green", label: "Practice", description: "Problems picked for your level" },
  { href: "/leaderboard", hue: "blue", label: "Leaderboard", description: "Members ranked by rating and solves" },
  { href: "/events", hue: "orange", label: "Events", description: "What is coming up, and what has been held" },
  { href: "/calendar", hue: "teal", label: "Calendar", description: "Every upcoming round, in IST" },
  { href: "/blog", hue: "pink", label: "Blog", description: "Editorials and guides by members" },
];

/** Behind "More". */
export const moreNavItems: readonly NavItem[] = [
  { href: "/members", hue: "teal", label: "Committee", description: "Who runs the club this year" },
  { href: "/hall-of-fame", hue: "gold", label: "Hall of Fame", description: "ICPC results and milestones" },
  { href: "/gallery", hue: "orange", label: "Gallery", description: "Photos from events and batches" },
  { href: "/compete", hue: "pink", label: "CP Bingo", description: "Race friends to solve a grid" },
  { href: "/compare", hue: "violet", label: "Compare", description: "Two members, side by side" },
  { href: "/about", hue: "blue", label: "About", description: "The club, and how to join" },
];

export const navItems: readonly NavItem[] = [...primaryNavItems, ...moreNavItems];

/** The hue of the section a page is in. Anything outside them is the club's blue. */
export function hueOfPath(pathname: string): Hue {
  return navItems.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.hue ?? "blue";
}
