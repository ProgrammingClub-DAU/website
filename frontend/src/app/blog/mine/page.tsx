"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PenLine } from "lucide-react";

import { PageHeader, Section } from "@/components/site/primitives";
import { SignInNotice } from "@/components/site/sign-in-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { BLOG_STATUS } from "@/lib/blog";
import { blogService } from "@/lib/services/blog";
import { formatServerTimestamp } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import type { BlogEditDto } from "@/types/api";

export default function MyPostsPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return (
    <>
      <PageHeader
        title="My posts"
        back={{ href: "/blog", label: "Blog" }}
        actions={
          <Button asChild>
            <Link href="/blog/write">
              <PenLine aria-hidden /> Write a post
            </Link>
          </Button>
        }
      />
      <Section>
        {isAuthenticated ? <MyPosts /> : <SignInNotice title="Sign in to see your posts" next="/blog/mine" />}
      </Section>
    </>
  );
}

function MyPosts() {
  const [posts, setPosts] = useState<BlogEditDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<BlogEditDto | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPosts((await blogService.mine()) ?? []);
      setFailed(false);
    } catch (err) {
      console.error("Failed to load your posts:", err);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (id: number) => {
    setSending(id);
    try {
      await blogService.submit(id);
      toast.success("Sent for review. An admin will publish it or reply.");
      await load();
    } catch (err) {
      toast.error(`Could not send it for review. ${apiErrorMessage(err, "Try again.")}`);
    } finally {
      setSending(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await blogService.remove(deleting.id);
      setPosts((prev) => prev && prev.filter((p) => p.id !== deleting.id));
      toast.success("Post deleted.");
    } catch (err) {
      toast.error(`Could not delete the post. ${apiErrorMessage(err, "Try again.")}`);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  };

  if (failed && !posts) {
    return <Notice tone="error" title="Could not load your posts" action={<Button onClick={load}>Try again</Button>} />;
  }
  if (!posts) {
    return (
      <div role="status">
        <span className="sr-only">Loading</span>
        <Skeleton className="h-48" />
      </div>
    );
  }
  if (posts.length === 0) {
    return (
      <Notice title="You have not written anything yet">
        An editorial for a problem you solved is a good place to start. An admin reads each post before it is published.
      </Notice>
    );
  }

  return (
    <>
      <ul className="border-t border-hairline">
        {posts.map((post) => {
          const status = BLOG_STATUS[post.status];
          const editable = post.status === "DRAFT" || post.status === "REJECTED";
          return (
            <li key={post.id} className="border-b border-hairline py-5">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                  <h2 className="text-lead leading-snug font-bold">{post.title}</h2>
                  <p className="mt-1.5 flex flex-wrap items-center gap-2.5 text-meta text-fg-muted">
                    <Pill tone={status.tone}>{status.label}</Pill>
                    Updated {formatServerTimestamp(post.updatedAt ?? post.createdAt, { dateStyle: "medium" })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {post.status === "PUBLISHED" && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/blog/${post.slug}`}>Read</Link>
                    </Button>
                  )}
                  {editable && (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => setDeleting(post)}>
                        Delete
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/blog/edit/${post.id}`}>Edit</Link>
                      </Button>
                    </>
                  )}
                  {post.status === "DRAFT" && (
                    <Button size="sm" onClick={() => submit(post.id)} disabled={sending === post.id}>
                      {sending === post.id ? "Sending…" : "Send for review"}
                    </Button>
                  )}
                </div>
              </div>
              {post.status === "REJECTED" && post.reviewNote && (
                <p className="mt-3 rounded-control bg-warn/10 px-4 py-3 text-sm whitespace-pre-wrap">
                  <span className="font-bold">The reviewer asked: </span>
                  {post.reviewNote}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete “${deleting?.title ?? ""}”?`}
        description="It is removed for good, including its text."
        confirmLabel="Delete post"
        busy={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
