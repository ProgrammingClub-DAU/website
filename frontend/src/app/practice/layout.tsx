import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Practice",
  description: "Codeforces problems picked for your level, from your own solving history.",
};

export default function PracticeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
