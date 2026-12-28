"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import apiClient, { SLOW_REQUEST_TIMEOUT_MS } from "@/lib/axios";
import { useAuthStore } from "@/store/auth";

/**
 * Ends every session the member has. The menu's Sign out only forgets this
 * browser's token; this makes the backend refuse all of them, which is what helps
 * after a lost device or a shared computer.
 */
export function SignOutEverywhere() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signOut = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiClient.post("/api/auth/sign-out-everywhere", null, { timeout: SLOW_REQUEST_TIMEOUT_MS });
      logout();
      router.push("/login");
    } catch {
      setError("Could not sign out your devices. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-fg-muted">
        Lost a device, or signed in on a shared computer? End all of your sessions.
      </p>
      <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
        Sign out on all devices
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Sign out on all devices?"
        description="Every browser you are signed in on is signed out, including this one. You can sign in again with Google at any time."
        confirmLabel="Sign out everywhere"
        danger={false}
        busy={busy}
        error={error}
        onConfirm={signOut}
        onCancel={() => {
          setConfirming(false);
          setError(null);
        }}
      />
    </div>
  );
}
