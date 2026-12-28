"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCheck, Undo2 } from "lucide-react";

import { AdminBody, AdminHeader, FormSheet, useConfirm } from "@/components/admin/ui";
import { pixelBurst } from "@/components/effects/pixel-burst";
import { MarkdownRenderer } from "@/components/site/markdown-renderer";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { blogService } from "@/lib/services/blog";
import { cn, timeAgo } from "@/lib/utils";
import { useAdminAttention } from "@/store/admin-attention";
import type { BlogEditDto } from "@/types/api";

const sentAt = (post: BlogEditDto) => timeAgo(post.submittedAt ?? post.createdAt);

/** The queue on the left, the post itself on the right, as readers will see it. */
export function BlogReviewManager() {
  const { posts: queue, loadPosts } = useAdminAttention();
  const [error, setError] = useState<string | null>(null);
  const linked = Number(useSearchParams().get("post"));
  /** Null is "whichever comes first" on a wide screen, and the list on a phone. */
  const [chosen, setChosen] = useState<number | null>(linked || null);
  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const publishButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    loadPosts().catch((err) => setError(apiErrorMessage(err, "Reload the page to try again.")));
  }, [loadPosts]);

  const picked = queue?.find((p) => p.id === chosen);
  const post = picked ?? queue?.[0];

  const publish = (item: BlogEditDto) =>
    confirm({
      title: `Publish ${item.title}?`,
      description: `It goes on the blog now, under ${item.authorName}'s name.`,
      confirmLabel: "Publish",
      danger: false,
      failure: "Could not publish the post.",
      run: async () => {
        await blogService.publish(item.id);
        pixelBurst(publishButton.current, 70);
        toast.success(`${item.title} is published.`);
        setChosen(null);
        await loadPosts();
      },
    });

  const sendBack = async () => {
    if (!post) return;
    setBusy(true);
    setNoteError(null);
    try {
      await blogService.reject(post.id, note.trim());
      toast.success(`Sent back to ${post.authorName} with your note.`);
      setSendingBack(false);
      setNote("");
      setChosen(null);
      await loadPosts();
    } catch (err) {
      setNoteError(apiErrorMessage(err, "Could not send the post back."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AdminHeader tab="blogs" />
      <AdminBody>
        {error && !queue ? (
          <Notice tone="error" title="The queue could not be loaded">
            {error}
          </Notice>
        ) : !queue ? (
          <div className="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
            <Skeleton className="h-48" />
            <Skeleton className="h-96" />
          </div>
        ) : !post ? (
          <Notice title="The queue is empty">Posts that members send for review appear here.</Notice>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
            <ul className={cn("space-y-1.5 lg:sticky lg:top-6", picked && "max-lg:hidden")}>
              {queue.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={item.id === post.id ? "true" : undefined}
                    onClick={() => {
                      setChosen(item.id);
                      window.scrollTo(0, 0);
                    }}
                    className={cn(
                      "w-full rounded-panel border p-4 text-left transition-colors",
                      item.id === post.id ? "border-primary/60 bg-surface-2 max-lg:border-border max-lg:bg-surface" : "border-border bg-surface hover:bg-surface-2"
                    )}
                  >
                    <span className="line-clamp-2 text-sm font-semibold">{item.title}</span>
                    <span className="mt-1 block text-meta text-fg-muted">
                      {item.authorName}, {sentAt(item)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <article className={cn("rounded-panel border border-border bg-surface", !picked && "max-lg:hidden")}>
              <div className="sticky top-14 z-10 flex flex-wrap items-center gap-2 rounded-t-panel border-b border-hairline bg-surface p-3 lg:top-0">
                <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setChosen(null)}>
                  <ArrowLeft aria-hidden /> Queue
                </Button>
                <p className="px-2 text-meta text-fg-muted max-sm:hidden">
                  By {post.authorName}, {post.readMinutes} min read
                </p>
                <div className="ml-auto flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSendingBack(true)}>
                    <Undo2 aria-hidden /> Send back
                  </Button>
                  <Button ref={publishButton} size="sm" onClick={() => publish(post)}>
                    <CheckCheck aria-hidden /> Publish
                  </Button>
                </div>
              </div>
              <div className="px-5 py-8 md:px-10">
                <h2 className="font-heading text-3xl leading-tight font-medium tracking-[-0.02em] text-balance md:text-4xl">{post.title}</h2>
                {post.tags && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {post.tags.split(",").map((tag) => (
                      <Pill key={tag}>{tag.trim()}</Pill>
                    ))}
                  </div>
                )}
                <div className="mt-8">
                  <MarkdownRenderer content={post.content} />
                </div>
              </div>
            </article>
          </div>
        )}
      </AdminBody>
      {post && (
        <FormSheet
          open={sendingBack}
          title="Send back to the author"
          description={`${post.authorName} sees your note, edits the post and can send it again.`}
          dirty={note !== ""}
          busy={busy}
          error={noteError}
          submitLabel="Send back"
          onClose={() => {
            setSendingBack(false);
            setNote("");
          }}
          onSubmit={sendBack}
        >
          <Field label="What needs to change" hint="Up to 500 characters." required>
            <Textarea required autoFocus rows={8} maxLength={500} placeholder="Explain why the greedy choice is safe, and add the time complexity." value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </FormSheet>
      )}
      {confirmDialog}
    </>
  );
}
