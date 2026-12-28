"use client";

import Script from "next/script";
import { useState, type FormEvent } from "react";

import { SignOutEverywhere } from "@/components/site/sign-out-everywhere";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { openUploadWidget } from "@/lib/cloudinary";
import { PROFILE_PLATFORMS, profileUrl, usernameFrom } from "@/lib/platform-profiles";
import { dashboardService } from "@/lib/services/dashboard";
import { ACADEMIC_YEAR_LABELS, type AcademicYear, type Profile } from "@/types/api";

function formFrom(profile: Profile) {
  return {
    name: profile.name ?? "",
    phoneNumber: profile.phoneNumber ?? "",
    academicYear: (profile.academicYear ?? "") as AcademicYear | "",
    codeforcesHandle: profile.codeforcesHandle ?? "",
    leetcodeHandle: profile.leetcodeHandle ?? "",
    codechef: usernameFrom("codechef", profile.codechefUrl),
    atcoder: usernameFrom("atcoder", profile.atcoderUrl),
    github: usernameFrom("github", profile.githubUrl),
    linkedin: usernameFrom("linkedin", profile.linkedinUrl),
    avatarUrl: profile.avatarUrl ?? "",
    notifyEvents: profile.notifyEvents ?? false,
    notifyContests: profile.notifyContests ?? false,
  };
}

const LINKED = ["codechef", "atcoder", "github", "linkedin"] as const;

/** The member's own details, in a drawer beside their profile. */
export function ProfileEditor({
  profile,
  open,
  onOpenChange,
  onSaved,
}: {
  profile: Profile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b border-hairline px-6 py-4">
          <SheetTitle>Edit profile</SheetTitle>
          <SheetDescription>What the club and other members see about you.</SheetDescription>
        </SheetHeader>
        {/* Mounted with the drawer, so it always starts from what is saved. */}
        {open && <EditorForm profile={profile} onClose={() => onOpenChange(false)} onSaved={onSaved} />}
      </SheetContent>
    </Sheet>
  );
}

function EditorForm({ profile, onClose, onSaved }: { profile: Profile; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(() => formFrom(profile));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pasteUrl, setPasteUrl] = useState(false);
  const set = (changes: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...changes }));

  const pickPhoto = () => {
    const opened = openUploadWidget({ folder: "cpclub/avatars", onUpload: (avatarUrl) => set({ avatarUrl }) });
    if (!opened) setPasteUrl(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      // The server replaces every field it receives, and stores a missing one as
      // empty, so the whole profile goes back each time.
      await dashboardService.updateProfile({
        name: form.name.trim(),
        phoneNumber: form.phoneNumber.trim(),
        academicYear: form.academicYear || null,
        codeforcesHandle: form.codeforcesHandle.trim() || null,
        leetcodeHandle: form.leetcodeHandle.trim() || null,
        // Members type a username; the column keeps the full profile link, which
        // is also what the attendance export writes out.
        codechefUrl: profileUrl("codechef", form.codechef),
        atcoderUrl: profileUrl("atcoder", form.atcoder),
        githubUrl: profileUrl("github", form.github),
        linkedinUrl: profileUrl("linkedin", form.linkedin),
        avatarUrl: form.avatarUrl.trim() || null,
        notifyEvents: form.notifyEvents,
        notifyContests: form.notifyContests,
      });
      toast.success("Profile saved.");
      onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save your profile. Check the fields and try again."));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
      <Script src="https://upload-widget.cloudinary.com/global/all.js" strategy="afterInteractive" />
      <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar src={form.avatarUrl} name={form.name || "Member"} size={64} />
            <Button type="button" variant="outline" size="sm" onClick={pickPhoto}>
              Change photo
            </Button>
          </div>
          {pasteUrl && (
            <Field label="Photo address" hint="Uploading is not available right now. Paste a link to an image instead.">
              <Input type="url" value={form.avatarUrl} onChange={(e) => set({ avatarUrl: e.target.value })} />
            </Field>
          )}
          <Field label="Full name" required>
            <Input required minLength={2} maxLength={100} autoComplete="name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Phone number" required hint="Seen by the committee only, unless you hold a club post.">
            <Input
              type="tel"
              required
              autoComplete="tel"
              placeholder="+91 98765 43210"
              value={form.phoneNumber}
              onChange={(e) => set({ phoneNumber: e.target.value })}
            />
          </Field>
          <Field label="Year of study" required>
            <Select required value={form.academicYear} onChange={(e) => set({ academicYear: e.target.value as AcademicYear | "" })}>
              <option value="">Choose your year</option>
              {Object.entries(ACADEMIC_YEAR_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <fieldset className="space-y-4">
          <legend className="mb-1 text-body font-bold">Handles</legend>
          <p className="text-sm text-fg-muted">Your username on each site, not a link.</p>
          <Field label="Codeforces" hint="Puts you on the leaderboard and the club ranklists.">
            <Input
              autoCapitalize="none"
              spellCheck={false}
              value={form.codeforcesHandle}
              onChange={(e) => set({ codeforcesHandle: e.target.value })}
            />
          </Field>
          <Field label="LeetCode">
            <Input
              autoCapitalize="none"
              spellCheck={false}
              value={form.leetcodeHandle}
              onChange={(e) => set({ leetcodeHandle: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            {LINKED.map((platform) => (
              <Field key={platform} label={PROFILE_PLATFORMS[platform].label}>
                <Input
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form[platform]}
                  onChange={(e) => set({ [platform]: e.target.value })}
                />
              </Field>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 text-body font-bold">Email</legend>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={form.notifyEvents}
              onChange={(e) => set({ notifyEvents: e.target.checked })}
              className="mt-0.5 size-4 accent-primary"
            />
            Remind me a day before each club event
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={form.notifyContests}
              onChange={(e) => set({ notifyContests: e.target.checked })}
              className="mt-0.5 size-4 accent-primary"
            />
            Send me the day&apos;s contests, on days that have any
          </label>
        </fieldset>

        <div className="border-t border-hairline pt-6">
          <SignOutEverywhere />
        </div>
      </div>

      <div className="border-t border-hairline px-6 py-4">
        {error && (
          <p role="alert" className="mb-3 rounded-control bg-bad/10 p-3 text-sm text-bad">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
