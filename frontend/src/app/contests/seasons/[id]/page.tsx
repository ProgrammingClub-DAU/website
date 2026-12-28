export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ChampionshipTable } from "@/components/site/championship-table";
import { PageHeader, Section } from "@/components/site/primitives";
import { getPublicChampionship } from "@/lib/public-data";
import { formatDay } from "@/lib/utils";

interface SeasonPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: SeasonPageProps): Promise<Metadata> {
  const data = await getPublicChampionship(Number((await params).id)).catch(() => null);
  return data
    ? { title: data.season.name, description: `Championship standings for ${data.season.name}.` }
    : { title: "Championship" };
}

export default async function SeasonPage({ params }: SeasonPageProps) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const data = await getPublicChampionship(id);
  if (!data) notFound();
  const { season } = data;

  return (
    <>
      <PageHeader
        algorithm="heapsort"
        back={{ href: "/contests", label: "Contests" }}
        title={season.name}
        description={`${formatDay(season.startsOn)} to ${formatDay(season.endsOn)}. ${
          season.countBest != null
            ? `Each member's best ${season.countBest} contests count towards the total.`
            : "Every contest counts towards the total."
        }`}
      />
      <Section>
        <ChampionshipTable data={data} />
      </Section>
    </>
  );
}
