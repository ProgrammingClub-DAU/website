export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CommentThread } from "@/components/site/comment-thread";
import { CopyLinkButton } from "@/components/site/copy-link-button";
import { MarkdownRenderer } from "@/components/site/markdown-renderer";
import { PostOutline } from "@/components/site/post-outline";
import { PageHeader, Section } from "@/components/site/primitives";
import { TagPill } from "@/components/ui/pill";
import { parseTags, plainText, withoutTitle } from "@/lib/blog";
import { ruleOf } from "@/lib/automaton";
import { hueFor } from "@/lib/hues";
import { getPublicPost } from "@/lib/public-data";
import { formatServerTimestamp } from "@/lib/utils";

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const post = await getPublicPost(decodeURIComponent((await params).slug)).catch(() => null);
  if (!post) return { title: "Post" };
  return { title: post.title, description: plainText(withoutTitle(post.content, post.title)).slice(0, 160), authors: [{ name: post.authorName }] };
}

export default async function PostPage({ params }: PostPageProps) {
  const post = await getPublicPost(decodeURIComponent((await params).slug));
  if (!post) notFound();
  const tags = parseTags(post.tags);

  return (
    <article data-hue={hueFor(post.slug)}>
      <PageHeader
        // Each post has a cellular automaton and a hue of its own, here and on the list of posts.
        algorithm="rule30"
        rule={ruleOf(post.slug)}
        back={{ href: "/blog", label: "Blog" }}
        title={post.title}
        description={
          <>
            By{" "}
            {post.authorId ? (
              <Link href={`/profile/${post.authorId}`} className="font-semibold text-foreground underline-offset-4 hover:underline">
                {post.authorName}
              </Link>
            ) : (
              <span className="font-semibold text-foreground">{post.authorName}</span>
            )}{" "}
            on {formatServerTimestamp(post.publishedAt ?? post.createdAt, { day: "numeric", month: "long", year: "numeric" })}.{" "}
            {post.readMinutes} min read.
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {tags.map((tag) => (
            <TagPill key={tag}>{tag}</TagPill>
          ))}
          <CopyLinkButton />
        </div>
      </PageHeader>
      <Section className="grid gap-x-16 lg:grid-cols-[minmax(0,46rem)_minmax(12rem,17rem)] lg:justify-between">
        <div className="min-w-0">
          <div id="post" className="reading">
            <div aria-hidden className="reading-progress fixed inset-x-0 top-16 z-40 h-[3px] bg-primary" />
            <MarkdownRenderer content={withoutTitle(post.content, post.title)} />
          </div>
          <CommentThread postId={post.id} />
        </div>
        <aside className="max-lg:hidden">
          <PostOutline of="post" />
        </aside>
      </Section>
    </article>
  );
}
