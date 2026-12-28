// Route Group: (dashboard) — groups data-driven user pages without affecting the URL.
// Public route remains /profile.

import type { Metadata } from "next";
import { cache } from "react";

import ProfileDashboard from "@/components/site/profile-dashboard";
import { dashboardService } from "@/lib/services/dashboard";

/** Best-effort name fetch — never throws, so a cold backend never 404s the page. */
const fetchName = cache(async (userId: string): Promise<string | null> => {
  try {
    const profile = await dashboardService.getUserProfileById(userId);
    return profile.name?.trim() || null;
  } catch {
    return null;
  }
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await fetchName(id);
  return {
    title: name ?? "Member profile",
    description: name
      ? `${name}'s Codeforces and LeetCode ratings and profile at Programming Club @ DAU.`
      : "A Programming Club @ DAU member's Codeforces and LeetCode ratings and profile links.",
  };
}

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The name comes with the page, so the heading is there before any script runs.
  return <ProfileDashboard userId={id} initialName={await fetchName(id)} />;
}
