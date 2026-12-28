import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Compare members",
  description: "Two members side by side: ratings, problems solved, and the contests they both entered.",
};

export default function CompareLayout({ children }: { children: React.ReactNode }) {
  return children;
}
