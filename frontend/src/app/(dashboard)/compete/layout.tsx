import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CP Bingo",
  description: "Race friends to a line of solved Codeforces problems on a shared grid.",
};

export default function CompeteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
