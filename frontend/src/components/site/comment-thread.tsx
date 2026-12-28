"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { commentsService } from "@/lib/services/comments";
import { formatServerTimestamp } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import type { CommentDto } from "@/types/api";

/** The server takes one comment every 20 seconds from each member. */
const COOLDOWN_SECONDS = 20;

export function CommentThread({ postId }: { postId: number | string }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [comments, setComments] = useState<CommentDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setComments((await commentsService.list(postId)) ?? []);
      setFailed(false);
    } catch (err) {
      console.error("Failed to load comments:", err);
      setFailed(true);
    }
  }, [postId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  /** True when it was posted, so the form knows to clear itself. */
  const post = async (body: string, parentId?: number) => {
    try {
      await commentsService.create(postId, { body, parentId });
      setCooldown(COOLDOWN_SECONDS);
      setReplyingTo(null);
      await load();
      return true;
    } catch (err) {
      toast.error(`Could not post your comment. ${apiErrorMessage(err, "Try again.")}`);
      return false;
    }
  };

  const edit = async (id: number, body: string) => {
    try {
      await commentsService.update(id, body);
      await load();
      return true;
    } catch (err) {
      toast.error(`Could not save the change. ${apiErrorMessage(err, "Comments can be edited for 15 minutes.")}`);
      return false;
    }
  };

  const remove = async () => {
    if (deleting === null) return;
    setBusy(true);
    try {
      await commentsService.remove(deleting);
      await load();
    } catch (err) {
      toast.error(`Could not delete the comment. ${apiErrorMessage(err, "Try again.")}`);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  };

  return (
    <section className="mt-16 border-t border-hairline pt-8">
      <h2 className="font-heading text-xl font-medium">
        Comments{comments && comments.length > 0 && <span className="ml-2 font-normal text-fg-muted">{comments.length}</span>}
      </h2>

      <div className="mt-5">
        {isAuthenticated ? (
          <CommentForm label="Add a comment" action="Comment" cooldown={cooldown} onSubmit={(body) => post(body)} />
        ) : (
          <p className="text-body text-fg-muted">
            <Link
              href={`/login?next=${encodeURIComponent(typeof window === "undefined" ? "/blog" : window.location.pathname)}`}
              suppressHydrationWarning
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Sign in
            </Link>{" "}
            to comment.
          </p>
        )}
      </div>

      {failed && !comments ? (
        <p className="mt-6 text-sm text-fg-muted">
          Could not load the comments.{" "}
          <button type="button" onClick={load} className="font-semibold text-primary underline-offset-4 hover:underline">
            Try again
          </button>
        </p>
      ) : !comments ? (
        <Skeleton className="mt-6 h-24" />
      ) : (
        <ul className="mt-8 space-y-8">
          {comments.map((comment) => (
            <li key={comment.id}>
              <Comment
                comment={comment}
                onReply={isAuthenticated ? () => setReplyingTo(replyingTo === comment.id ? null : comment.id) : undefined}
                onEdit={edit}
                onDelete={setDeleting}
              />
              {(comment.replies?.length || replyingTo === comment.id) && (
                <ul className="mt-5 ml-4 space-y-5 border-l-2 border-hairline pl-5 sm:ml-5 sm:pl-8">
                  {comment.replies?.map((reply) => (
                    <li key={reply.id}>
                      <Comment comment={reply} onEdit={edit} onDelete={setDeleting} />
                    </li>
                  ))}
                  {replyingTo === comment.id && (
                    <li>
                      <CommentForm
                        label={`Reply to ${comment.author.name}`}
                        action="Reply"
                        autoFocus
                        cooldown={cooldown}
                        onSubmit={(body) => post(body, comment.id)}
                        onCancel={() => setReplyingTo(null)}
                      />
                    </li>
                  )}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this comment?"
        description="Its text is removed. Replies to it stay."
        confirmLabel="Delete comment"
        busy={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}

function CommentForm({
  label,
  action,
  initial = "",
  cooldown = 0,
  autoFocus,
  onSubmit,
  onCancel,
}: {
  label: string;
  action: string;
  initial?: string;
  cooldown?: number;
  autoFocus?: boolean;
  onSubmit: (body: string) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(initial);
  const [sending, setSending] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || sending || cooldown > 0) return;
        setSending(true);
        const done = await onSubmit(text.trim());
        setSending(false);
        if (done) setText("");
      }}
      className="space-y-2.5"
    >
      <Textarea aria-label={label} placeholder={label} autoFocus={autoFocus} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex items-center justify-end gap-2">
        {cooldown > 0 && text.trim() && (
          <span className="mr-auto text-meta text-fg-muted">You can post again in {cooldown} seconds.</span>
        )}
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!text.trim() || sending || cooldown > 0}>
          {sending ? "Sending…" : action}
        </Button>
      </div>
    </form>
  );
}

function Comment({
  comment,
  onReply,
  onEdit,
  onDelete,
}: {
  comment: CommentDto;
  onReply?: () => void;
  onEdit: (id: number, body: string) => Promise<boolean>;
  onDelete: (id: number) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (comment.deleted) return <p className="text-sm text-fg-muted italic">This comment was deleted.</p>;

  return (
    <div className="flex gap-3.5">
      <Avatar src={comment.author.avatarUrl} name={comment.author.name} size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2.5 text-sm">
          <Link href={`/profile/${comment.author.id}`} className="font-bold underline-offset-4 hover:underline">
            {comment.author.name}
          </Link>
          <span className="text-meta text-fg-muted">
            {formatServerTimestamp(comment.createdAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
            {comment.editedAt && ", edited"}
          </span>
        </p>
        {editing ? (
          <div className="mt-2">
            <CommentForm
              label="Edit your comment"
              action="Save"
              initial={comment.body ?? ""}
              autoFocus
              onCancel={() => setEditing(false)}
              onSubmit={async (body) => {
                const done = await onEdit(comment.id, body);
                if (done) setEditing(false);
                return done;
              }}
            />
          </div>
        ) : (
          <>
            <p className="mt-0.5 text-body break-words whitespace-pre-wrap">{comment.body}</p>
            <div className="mt-1 -ml-2 flex">
              {onReply && (
                <Button variant="ghost" size="xs" onClick={onReply}>
                  Reply
                </Button>
              )}
              {comment.canEdit && (
                <Button variant="ghost" size="xs" onClick={() => setEditing(true)} title="Possible for 15 minutes after posting">
                  Edit
                </Button>
              )}
              {comment.canDelete && (
                <Button variant="ghost" size="xs" onClick={() => onDelete(comment.id)}>
                  Delete
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
