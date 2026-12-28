import { create } from "zustand";

import { blogService } from "@/lib/services/blog";
import { syncService } from "@/lib/services/sync";
import type { BlogEditDto, SyncHealthDto } from "@/types/api";

/** Sync states an admin should look at. */
export const isSyncProblem = (h: SyncHealthDto) =>
  h.status === "FAILING" || h.status === "STALE" || h.status === "DEGRADED";

/**
 * What is waiting for an admin: the counts beside the sidebar links, the
 * overview's list, and the two sections that work through them share this, so
 * publishing a post takes it off all three. Null until first loaded.
 */
interface AdminAttention {
  posts: BlogEditDto[] | null;
  health: SyncHealthDto[] | null;
  loadPosts: () => Promise<void>;
  loadHealth: () => Promise<void>;
}

export const useAdminAttention = create<AdminAttention>((set) => ({
  posts: null,
  health: null,
  loadPosts: async () => set({ posts: await blogService.reviewQueue() }),
  loadHealth: async () => set({ health: await syncService.getHealth() }),
}));
