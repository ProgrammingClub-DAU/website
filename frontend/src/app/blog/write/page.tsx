"use client";

import { BlogEditor } from "@/components/site/blog-editor";
import { PageHeader, Section } from "@/components/site/primitives";
import { SignInNotice } from "@/components/site/sign-in-notice";
import { useAuthStore } from "@/store/auth";

export default function WritePostPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (isAuthenticated) return <BlogEditor />;
  return (
    <>
      <PageHeader title="Write a post" back={{ href: "/blog", label: "Blog" }} />
      <Section>
        <SignInNotice title="Sign in to write" next="/blog/write">
          Any member can write a post. An admin reads it before it is published.
        </SignInNotice>
      </Section>
    </>
  );
}
