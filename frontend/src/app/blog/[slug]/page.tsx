export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CommentThread } from "@/components/site/comment-thread";
import { CopyLinkButton } from "@/components/site/copy-link-button";
import { MarkdownRenderer } from "@/components/site/markdown-renderer";
import { PageHeader, Section } from "@/components/site/primitives";
import { Pill } from "@/components/ui/pill";
import { parseTags, plainText, withoutTitle } from "@/lib/blog";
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
    <article>
      <PageHeader
        className="max-w-3xl"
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
            <Pill key={tag}>{tag}</Pill>
          ))}
          <CopyLinkButton />
        </div>
      </PageHeader>
      <Section className="max-w-3xl">
        <MarkdownRenderer content={withoutTitle(post.content, post.title)} />
        <CommentThread postId={post.id} />
      </Section>
    </article>
  );
}
