"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { Section } from "@/components/site/primitives";
import { useAuthStore } from "@/store/auth";

export default function ProfileRedirectPage() {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    // Only redirect once we have a definitive auth state
    if (!isAuthenticated) {
      router.replace("/login?next=/profile");
    } else if (user?.id) {
      router.replace(`/profile/${user.id}`);
    }
  }, [isAuthenticated, user, router]);

  return (
    <Section className="pt-24 text-center text-fg-muted">
      <p role="status">Opening your profile</p>
    </Section>
  );
}
