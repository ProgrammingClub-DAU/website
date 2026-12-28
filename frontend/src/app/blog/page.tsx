// Rendered per request, never at build time; the data is cached for 60 seconds.
export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { PenLine } from "lucide-react";

import { BlogList, type PostSummary } from "@/components/site/blog-list";
import { PageHeader, Section } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { parseTags, plainText, withoutTitle } from "@/lib/blog";
import { getPublicPosts } from "@/lib/public-data";

export const metadata: Metadata = {
  title: "Blog",
  description: "Contest editorials, algorithm guides and other writing by members of the Programming Club @ DAU.",
};

export default async function BlogPage() {
  const posts = await getPublicPosts()
    .then((page): PostSummary[] =>
      page.content.map((post) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        authorName: post.authorName,
        date: post.publishedAt ?? post.createdAt,
        readMinutes: post.readMinutes,
        commentCount: post.commentCount,
        tags: parseTags(post.tags),
        text: plainText(withoutTitle(post.content, post.title)),
      }))
    )
    .catch((error) => {
      console.error("Blog page: could not load posts:", error);
      return null;
    });

  return (
    <>
      <PageHeader
        algorithm="rule30"
        title="Blog"
        description="Contest editorials, algorithm guides and other writing by club members."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/blog/mine">My posts</Link>
            </Button>
            <Button asChild>
              <Link href="/blog/write">
                <PenLine aria-hidden /> Write a post
              </Link>
            </Button>
          </>
        }
      />
      <Section>
        {posts ? (
          <BlogList posts={posts} />
        ) : (
          <Notice tone="error" title="Could not load the blog">
            The server may be waking up. Refresh in a few seconds.
          </Notice>
        )}
      </Section>
    </>
  );
}
