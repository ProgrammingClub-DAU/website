"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

import { Overview } from "@/components/admin/overview";
import { Skeleton } from "@/components/ui/notice";
import { toAdminTab, type AdminTab } from "@/lib/admin-sections";

function Loading() {
  return (
    <div className="container-page space-y-6 pt-10" role="status">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-24" />
      <Skeleton className="h-72" />
    </div>
  );
}

// Each section is its own chunk, fetched the first time it is opened.
const SECTIONS: Record<Exclude<AdminTab, "overview">, React.ComponentType> = {
  members: dynamic(() => import("@/components/admin/members-tab").then((m) => m.MembersTab), { loading: Loading }),
  cpGroup: dynamic(() => import("@/components/admin/cp-group-tab").then((m) => m.CpGroupTab), { loading: Loading }),
  events: dynamic(() => import("@/components/admin/events-tab").then((m) => m.EventsTab), { loading: Loading }),
  contests: dynamic(() => import("@/components/admin/contests-manager").then((m) => m.ContestsManager), { loading: Loading }),
  awards: dynamic(() => import("@/components/admin/awards-manager").then((m) => m.AwardsManager), { loading: Loading }),
  blogs: dynamic(() => import("@/components/admin/blog-review-manager").then((m) => m.BlogReviewManager), { loading: Loading }),
  galleries: dynamic(() => import("@/components/admin/galleries-tab").then((m) => m.GalleriesTab), { loading: Loading }),
  hallOfFame: dynamic(() => import("@/components/admin/hall-of-fame-manager").then((m) => m.HallOfFameManager), { loading: Loading }),
  sync: dynamic(() => import("@/components/admin/sync-manager").then((m) => m.SyncManager), { loading: Loading }),
};

// The layout only renders this in the browser, once it knows who is looking, so
// useSearchParams needs no Suspense boundary here.
export default function AdminPage() {
  const tab = toAdminTab(useSearchParams().get("tab"));
  if (tab === "overview") return <Overview />;
  const Section = SECTIONS[tab];
  return <Section />;
}
