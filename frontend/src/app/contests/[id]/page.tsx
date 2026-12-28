export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ContestView } from "@/components/site/contest-view";
import { getPublicClubContest, getPublicUpsolve } from "@/lib/public-data";

interface ContestPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ContestPageProps): Promise<Metadata> {
  const detail = await getPublicClubContest(Number((await params).id)).catch(() => null);
  if (!detail) return { title: "Contest" };
  return {
    title: detail.contest.name,
    description: `Club ranklist and upsolving for ${detail.contest.name}, with ${detail.contest.participantCount} participants.`,
  };
}

export default async function ContestPage({ params }: ContestPageProps) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [detail, upsolve] = await Promise.all([
    getPublicClubContest(id),
    // The ranklist is worth showing without it.
    getPublicUpsolve(id).catch(() => null),
  ]);
  if (!detail) notFound();
  return <ContestView initialDetail={detail} initialUpsolve={upsolve} />;
}
