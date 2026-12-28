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
}

/** In the bar on a wide screen: what members come back for. */
export const primaryNavItems: readonly NavItem[] = [
  { href: "/contests", label: "Contests", description: "Club rounds, ranklists and upsolving" },
  { href: "/practice", label: "Practice", description: "Problems picked for your level" },
  { href: "/leaderboard", label: "Leaderboard", description: "Members ranked by rating and solves" },
  { href: "/events", label: "Events", description: "What is coming up, and what has been held" },
  { href: "/calendar", label: "Calendar", description: "Every upcoming round, in IST" },
  { href: "/blog", label: "Blog", description: "Editorials and guides by members" },
];

/** Behind "More". */
export const moreNavItems: readonly NavItem[] = [
  { href: "/members", label: "Committee", description: "Who runs the club this year" },
  { href: "/hall-of-fame", label: "Hall of Fame", description: "ICPC results and milestones" },
  { href: "/gallery", label: "Gallery", description: "Photos from events and batches" },
  { href: "/compete", label: "CP Bingo", description: "Race friends to solve a grid" },
  { href: "/compare", label: "Compare", description: "Two members, side by side" },
  { href: "/about", label: "About", description: "The club, and how to join" },
];

export const navItems: readonly NavItem[] = [...primaryNavItems, ...moreNavItems];
