/** How someone gets onto the leaderboard. Each step links to where it is done. */
export const howItWorks = [
  {
    title: "Sign in",
    body: "Use your DAU Google account. You do not need any contest experience.",
    href: "/login",
    hue: "blue",
  },
  {
    title: "Add your handles",
    body: "Codeforces and LeetCode feed the leaderboard. CodeChef and AtCoder show on your profile.",
    href: "/profile",
    hue: "violet",
  },
  {
    title: "Solve and compete",
    body: "Your rating, solves and practice problems update on their own from there.",
    href: "/practice",
    hue: "green",
  },
] as const;
