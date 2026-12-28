"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";

import { PageHeader, Section } from "@/components/site/primitives";
import { pixelBurst } from "@/components/effects/pixel-burst";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { blogService } from "@/lib/services/blog";
import { cn } from "@/lib/utils";
import type { BlogEditDto } from "@/types/api";

// The Markdown and maths libraries are large; the page is usable before they arrive.
const Preview = dynamic(() => import("@/components/site/markdown-renderer").then((m) => m.MarkdownRenderer), { ssr: false });

/** Column limits on blog_posts; checked here so the member hears about them before saving. */
const TITLE_MIN = 3;
const TITLE_MAX = 255;
const TAGS_MAX = 255;

const PLACEHOLDER = `## The idea
Explain the observation that solves the problem.

The sum is $n(n+1)/2$.

\`\`\`cpp
// your solution
\`\`\``;

type Action = "save" | "submit" | "delete";

/** Write a new post, or edit one that has not been published. */
export function BlogEditor({ post }: { post?: BlogEditDto }) {
  const router = useRouter();
  const saved = { title: post?.title ?? "", tags: post?.tags ?? "", content: post?.content ?? "" };
  const [title, setTitle] = useState(saved.title);
  const [tags, setTags] = useState(saved.tags);
  const [content, setContent] = useState(saved.content);
  const [pane, setPane] = useState<"write" | "preview">("write");
  const [busy, setBusy] = useState<Action | null>(null);
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({});
  const [confirming, setConfirming] = useState(false);
  // Set once the post exists on the server, so a retry after a failed submit
  // updates that draft instead of creating a second one.
  const [draftId, setDraftId] = useState<number | null>(post?.id ?? null);
  const [left, setLeft] = useState(false);
  // Typing stays smooth: the preview catches up when the browser has time.
  const previewed = useDeferredValue(content);
  const dirty = !left && (title !== saved.title || tags !== saved.tags || content !== saved.content);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const validate = () => {
    const length = title.trim().length;
    const found = {
      title:
        length === 0
          ? "Give the post a title."
          : length < TITLE_MIN
            ? `Use at least ${TITLE_MIN} characters.`
            : undefined,
      content: content.trim() ? undefined : "The post is empty.",
    };
    setErrors(found);
    if (found.content) setPane("write");
    return !found.title && !found.content;
  };

  const saveDraft = async (): Promise<number> => {
    const fields = { title: title.trim(), content: content.trim(), tags: tags.trim() || undefined };
    if (draftId != null) {
      await blogService.update(draftId, fields);
      return draftId;
    }
    const created = await blogService.create({ ...fields, published: false });
    setDraftId(created.id);
    return created.id;
  };

  const run = async (action: Action) => {
    if (action !== "delete" && !validate()) return;
    setBusy(action);
    let id: number | null = null;
    try {
      if (action === "delete") {
        await blogService.remove(draftId!);
        toast.success("Post deleted.");
      } else {
        id = await saveDraft();
        if (action === "submit") await blogService.submit(id);
        if (action === "submit") pixelBurst(document.activeElement, 70);
        toast.success(action === "submit" ? "Sent for review. An admin will publish it or reply." : "Draft saved.");
      }
      setLeft(true);
      router.push("/blog/mine");
    } catch (err) {
      const reason = apiErrorMessage(err, "Try again.");
      toast.error(
        action === "delete"
          ? `Could not delete the post. ${reason}`
          : id != null
            ? `The post is saved as a draft, but could not be sent for review. ${reason}`
            : `Could not save the post. ${reason}`
      );
      setBusy(null);
      setConfirming(false);
    }
  };

  return (
    <>
      <PageHeader
        back={{ href: post ? "/blog/mine" : "/blog", label: post ? "My posts" : "Blog" }}
        title={post ? "Edit post" : "Write a post"}
        actions={
          <>
            {post && (
              <Button variant="destructive" onClick={() => setConfirming(true)} disabled={busy !== null}>
                Delete
              </Button>
            )}
            <Button variant="outline" onClick={() => run("save")} disabled={busy !== null}>
              {busy === "save" ? "Saving…" : "Save draft"}
            </Button>
            <Button onClick={() => run("submit")} disabled={busy !== null}>
              {busy === "submit" ? "Sending…" : "Send for review"}
            </Button>
          </>
        }
      />
      <Section className="space-y-6">
        {post?.status === "REJECTED" && post.reviewNote && (
          <div className="rounded-panel bg-warn/10 px-5 py-4">
            <h2 className="text-body font-bold">What the reviewer asked for</h2>
            <p className="mt-1 text-body whitespace-pre-wrap">{post.reviewNote}</p>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field label="Title" required error={errors.title}>
            <Input maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} className="h-12 text-lead font-semibold" />
          </Field>
          <Field label="Topics">
            <Input
              maxLength={TAGS_MAX}
              placeholder="dp, graphs, editorial"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="h-12"
            />
          </Field>
        </div>

        {/* Side by side where there is room; one at a time on a phone. */}
        <Segmented
          label="View"
          className="lg:hidden"
          value={pane}
          onChange={setPane}
          options={[
            { value: "write", label: "Write" },
            { value: "preview", label: "Preview" },
          ]}
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Field
            label="Post"
            required
            error={errors.content}
            hint="Markdown. Maths goes between $ signs, and code between ``` lines."
            className={cn(pane === "preview" && "max-lg:hidden")}
          >
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={PLACEHOLDER}
              className="min-h-[60vh] resize-y p-4 font-mono text-meta leading-6"
            />
          </Field>
          <div className={cn("min-w-0", pane === "write" && "max-lg:hidden")}>
            <p className="mb-1.5 text-sm font-medium">Preview</p>
            <div className="min-h-[60vh] rounded-control border border-hairline p-5">
              {previewed.trim() ? (
                <Preview content={previewed} />
              ) : (
                <p className="text-sm text-fg-muted">Your post appears here as readers will see it.</p>
              )}
            </div>
          </div>
        </div>
      </Section>
      <ConfirmDialog
        open={confirming}
        title="Delete this post?"
        description="It is removed for good, including its text."
        confirmLabel="Delete post"
        busy={busy === "delete"}
        onConfirm={() => run("delete")}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
