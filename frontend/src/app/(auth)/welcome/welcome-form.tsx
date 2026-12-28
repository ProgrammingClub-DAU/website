"use client";

// The one question a Google sign-in cannot answer, asked once, on the first visit.

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import axios from "axios";
import { PixelField } from "@/components/effects/pixel-field";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/notice";
import { dashboardService } from "@/lib/services/dashboard";
import { useAuthStore } from "@/store/auth";
import { ACADEMIC_YEAR_LABELS, type AcademicYear, type Profile } from "@/types/api";

const YEAR_OPTIONS = [
  { value: "FIRST_YEAR", label: ACADEMIC_YEAR_LABELS.FIRST_YEAR, hint: "Just joined DAU" },
  {
    value: "SECOND_YEAR_ONWARDS",
    label: ACADEMIC_YEAR_LABELS.SECOND_YEAR_ONWARDS,
    hint: "Second year or later",
  },
] as const;

export default function WelcomeForm() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [academicYear, setAcademicYear] = useState<AcademicYear | "">("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [codeforcesHandle, setCodeforcesHandle] = useState("");

  useEffect(() => {
    // Nothing here is reachable without an account, and arriving signed out
    // means a stale link or an expired session rather than a new member.
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }

    let cancelled = false;

    dashboardService
      .getProfile()
      .then((loaded) => {
        if (cancelled) return;

        // Someone who already answered does not get asked again, however they
        // reached this URL.
        if (loaded.academicYear) {
          router.replace("/profile");
          return;
        }

        setProfile(loaded);
        // Prefilled with whatever Google supplied, which is a starting point and
        // not an answer: Workspace accounts often carry a name in capitals, or
        // with the roll number in front of it, and an account with no name claim
        // at all falls back to the student ID -- so some members arrive here
        // called "202401226".
        setName(loaded.name ?? "");
        setPhoneNumber(loaded.phoneNumber ?? "");
        setCodeforcesHandle(loaded.codeforcesHandle ?? "");
        setIsLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load your account. Please reload the page.");
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.id, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!academicYear) {
      setError("Please choose your year to continue.");
      return;
    }
    if (!profile) return;

    setIsSaving(true);
    try {
      // The profile endpoint replaces every field it receives, so the whole
      // profile goes back, not just what this screen asked about.
      await dashboardService.updateProfile({
        name: name.trim(),
        phoneNumber: phoneNumber.trim() || null,
        codeforcesHandle: codeforcesHandle.trim() || null,
        leetcodeHandle: profile.leetcodeHandle,
        codechefUrl: profile.codechefUrl,
        atcoderUrl: profile.atcoderUrl,
        githubUrl: profile.githubUrl,
        linkedinUrl: profile.linkedinUrl,
        avatarUrl: profile.avatarUrl,
        academicYear,
      });

      router.push("/profile");
    } catch (err: unknown) {
      let msg = "Could not save. Please try again.";
      if (axios.isAxiosError(err) && err.response) {
        const data = err.response.data as { message?: string } | undefined;
        msg = data?.message ?? msg;
      }
      setError(msg);
      setIsSaving(false);
    }
  };

  const firstName = name.trim().split(" ")[0];

  return (
    <div className="relative flex min-h-[calc(100dvh-4rem)] flex-col items-center justify-center px-5 py-14">
      <PixelField />
      <div className="relative w-full max-w-lg rounded-panel border border-border bg-surface p-7 shadow-float sm:p-9">
        <h1 className="font-heading text-3xl font-medium tracking-[-0.02em]">
          {firstName ? `Welcome, ${firstName}` : "Welcome"}
        </h1>
        <p className="mt-2 text-body text-fg-muted">Check your name and pick your year. That is all we need.</p>

        {isLoading ? (
          <div className="mt-8 space-y-6" role="status">
            <span className="sr-only">Loading your account</span>
            <Skeleton className="h-16" />
            <Skeleton className="h-28" />
            <Skeleton className="h-16" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <Field label="Your name" required hint="How you appear on the leaderboard.">
              <Input
                type="text"
                required
                autoComplete="name"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>

            <fieldset>
              <legend className="text-sm font-medium">Year of study</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {YEAR_OPTIONS.map((option) => (
                  <label key={option.value} className="cursor-pointer">
                    <input
                      type="radio"
                      name="academicYear"
                      value={option.value}
                      checked={academicYear === option.value}
                      onChange={() => setAcademicYear(option.value)}
                      className="peer sr-only"
                    />
                    <span className="block h-full rounded-control border border-input px-3.5 py-3 transition-colors hover:border-hairline-strong peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                      <span className="block text-sm font-semibold">{option.label}</span>
                      <span className="block text-meta text-fg-muted">{option.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Optional on purpose. A new member may not have a Codeforces account
                yet, and should still get in. Their profile keeps asking. */}
            <Field label="Codeforces handle" hint="Puts you on the leaderboard. You can add it later.">
              <Input
                type="text"
                placeholder="tourist"
                autoCapitalize="none"
                spellCheck={false}
                value={codeforcesHandle}
                onChange={(e) => setCodeforcesHandle(e.target.value)}
              />
            </Field>

            <Field label="Phone number" hint="So an organiser can reach you about an event.">
              <Input
                type="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </Field>

            {error && (
              <p role="alert" className="rounded-control bg-bad/10 p-3 text-sm text-bad">
                {error}
              </p>
            )}

            <Button type="submit" disabled={isSaving || !profile} className="w-full">
              {isSaving ? "Saving…" : "Save and continue"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
