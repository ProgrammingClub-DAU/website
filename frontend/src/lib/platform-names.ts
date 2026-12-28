const NAMES: Record<string, string> = {
  CODEFORCES: "Codeforces",
  LEETCODE: "LeetCode",
  CODECHEF: "CodeChef",
  ATCODER: "AtCoder",
};

/** "CODEFORCES" -> "Codeforces". An unknown platform keeps the name it came with. */
export function platformName(platform: string | null | undefined): string {
  if (!platform) return "Contest";
  return NAMES[platform.toUpperCase()] ?? platform;
}
