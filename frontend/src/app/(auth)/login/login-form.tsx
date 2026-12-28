"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PixelField } from "@/components/effects/pixel-field";
import { GoogleSignInButton } from "@/components/site/google-sign-in-button";
import { apiClient } from "@/lib/axios";
import { mapAuthResponseToUser, useAuthStore, type ApiResponse, type AuthResponse } from "@/store/auth";

/**
 * Where to go after signing in: the page that asked for it, as `?next=`.
 *
 * Only a path on this site. Resolved against our own origin and compared, since
 * "//evil.example" and "/\evil.example" both look like paths and are not.
 */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next?.startsWith("/")) return "/";
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}

export default function LoginForm() {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  const [error, setError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  /**
   * Exchanges Google's ID token for a session here.
   *
   * The token is not inspected in the browser. Whether this person may sign in
   * is decided on the server, where the answer cannot be edited.
   */
  const handleCredential = async (idToken: string) => {
    setError(null);
    setIsSigningIn(true);
    try {
      const response = await apiClient.post<ApiResponse<AuthResponse>>("/api/auth/google", { idToken });
      const authData = response.data.data;
      login(mapAuthResponseToUser(authData), authData.token);
      // A member with no year on record has never answered the welcome question.
      router.push(authData.academicYear ? nextPath() : "/welcome");
    } catch (err: unknown) {
      let message = "Sign-in failed. Try again.";
      if (axios.isAxiosError(err)) {
        // The server's message names the actual problem, usually a personal
        // account used instead of the university one.
        message = err.response
          ? ((err.response.data as { message?: string } | undefined)?.message ?? message)
          : "Cannot reach the server. Check your connection and try again.";
      }
      setError(message);
      setIsSigningIn(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100dvh-4rem)] flex-col items-center justify-center px-5 py-14">
      <PixelField />
      <div className="relative w-full max-w-md rounded-panel border border-border bg-surface p-7 shadow-float sm:p-9">
        <h1 className="font-heading text-3xl font-medium tracking-[-0.02em]">Sign in</h1>
        <p className="mt-2 text-body text-fg-muted">
          Use your DAU Google account, the one ending in{" "}
          <span className="font-semibold text-foreground">@dau.ac.in</span>. Your first sign-in creates your account.
        </p>

        <div className="mt-8">
          <GoogleSignInButton onCredential={handleCredential} busy={isSigningIn} />
        </div>

        {error && (
          <p id="login-api-error" role="alert" className="mt-4 rounded-control bg-bad/10 p-3 text-sm text-bad">
            {error}
          </p>
        )}

        <p className="mt-10 border-t border-hairline pt-4 text-meta text-fg-muted">
          We keep your name, email and the handles you add.{" "}
          <Link href="/privacy" className="font-semibold text-primary underline-offset-4 hover:underline">
            Privacy policy
          </Link>
        </p>
      </div>
    </div>
  );
}
