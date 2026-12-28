"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";

import { BlogEditor } from "@/components/site/blog-editor";
import { PageHeader, Section } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/notice";
import { apiErrorMessage } from "@/lib/api-error";
import { blogService } from "@/lib/services/blog";
import type { BlogEditDto } from "@/types/api";

export default function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [post, setPost] = useState<BlogEditDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    blogService
      .getForEditing(id)
      .then((data) => !ignore && setPost(data))
      .catch((err) => !ignore && setError(apiErrorMessage(err, "It may have been deleted, or belong to someone else.")));
    return () => {
      ignore = true;
    };
  }, [id]);

  if (post) return <BlogEditor key={post.id} post={post} />;
  return (
    <>
      <PageHeader title="Edit post" back={{ href: "/blog/mine", label: "My posts" }} />
      <Section>
        {error ? (
          <Notice
            tone="error"
            title="Could not open this post"
            action={
              <Button asChild variant="outline">
                <Link href="/blog/mine">My posts</Link>
              </Button>
            }
          >
            {error}
          </Notice>
        ) : (
          <div role="status">
            <span className="sr-only">Loading</span>
            <Skeleton className="h-[60vh]" />
          </div>
        )}
      </Section>
    </>
  );
}
