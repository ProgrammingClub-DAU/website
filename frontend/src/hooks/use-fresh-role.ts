"use client";

import { useEffect } from "react";

import { dashboardService } from "@/lib/services/dashboard";
import { useAuthStore } from "@/store/auth";

/**
 * Roles change while a member is signed in, and nothing tells this browser.
 * Reading the profile once per load keeps the menu honest without a sign-out.
 * A failed read keeps the stored role; the API enforces the real one anyway.
 */
export function useFreshRole() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id);
  const syncUser = useAuthStore((s) => s.syncUser);

  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    let cancelled = false;
    dashboardService
      .getProfile()
      .then((profile) => {
        if (cancelled) return;
        syncUser({ role: profile.role, clubRole: profile.clubRole, avatarUrl: profile.avatarUrl });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userId, syncUser]);
}
