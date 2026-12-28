"use client";

import React, { useState, useEffect } from "react";
import {
  FileText,
  CheckCircle2,
  XCircle,
  Eye,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { blogService } from "@/lib/services/blog";
import { apiErrorMessage } from "@/lib/api-error";
import { MarkdownRenderer } from "@/components/site/markdown-renderer";
import type { BlogEditDto } from "@/types/api";
import { serverDate } from "@/lib/utils";

export function BlogReviewManager() {
  const [queue, setQueue] = useState<BlogEditDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<BlogEditDto | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [rejectingPost, setRejectingPost] = useState<BlogEditDto | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadQueue = async () => {
    try {
      const res = await blogService.reviewQueue();
      setQueue(res || []);
    } catch (err) {
      console.error("Failed to load review queue:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const handleApprove = async (id: number) => {
    setActionLoadingId(id);
    setStatusMessage(null);
    try {
      await blogService.publish(id);
      setStatusMessage("Post approved and published successfully.");
      setSelectedPost(null);
      await loadQueue();
    } catch (err) {
      console.error("Failed to publish post:", err);
      alert(`Failed to publish post: ${apiErrorMessage(err, "Please try again.")}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingPost || !rejectNote.trim()) return;

    setActionLoadingId(rejectingPost.id);
    try {
      await blogService.reject(rejectingPost.id, rejectNote.trim());
      setStatusMessage("Post rejected with feedback note.");
      setRejectingPost(null);
      setRejectNote("");
      setSelectedPost(null);
      await loadQueue();
    } catch (err) {
      console.error("Failed to reject post:", err);
      alert(`Failed to reject post: ${apiErrorMessage(err, "Please try again.")}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center tabular-nums text-xs text-fg-muted animate-pulse">
        Loading blog review queue...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-panel border border-border bg-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <FileText className="size-4 text-primary" />
            Editorial Review Queue
          </h3>
          <p className="text-xs text-fg-muted mt-0.5">
            Review member-submitted contest writeups, tutorials, and articles before publication.
          </p>
        </div>
        <span className="text-xs tabular-nums px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/30">
          {queue.length} pending review
        </span>
      </div>

      {statusMessage && (
        <div className="rounded-panel bg-surface-2 border border-border p-3 text-xs tabular-nums text-foreground flex items-center gap-2">
          <CheckCircle2 className="size-4 text-ok shrink-0" />
          {statusMessage}
        </div>
      )}

      {/* Review Queue List */}
      {queue.length === 0 ? (
        <div className="rounded-panel border border-border bg-surface p-12 text-center text-xs text-fg-muted tabular-nums">
          The review queue is completely clear! No articles waiting for review.
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((post) => {
            const isActing = actionLoadingId === post.id;
            const isPreviewing = selectedPost?.id === post.id;

            return (
              <div
                key={post.id}
                className="rounded-panel border border-border bg-surface p-5 space-y-4 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <span className="text-xs tabular-nums px-2 py-0.5 rounded-full bg-warn/15 text-warn border border-warn/30">
                      Pending Review
                    </span>
                    <h4 className="text-base font-bold text-foreground mt-1.5">{post.title}</h4>
                    <div className="flex flex-wrap items-center gap-4 mt-1 text-xs tabular-nums text-fg-muted">
                      <span>Author: {post.authorName}</span>
                      <span>Tags: {post.tags || "None"}</span>
                      <span>
                        Submitted:{" "}
                        {post.submittedAt
                          ? serverDate(post.submittedAt).toLocaleDateString("en-IN")
                          : serverDate(post.createdAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPost(isPreviewing ? null : post)}
                      className="inline-flex items-center gap-1 rounded-panel border border-border bg-surface-2 px-3 py-1.5 text-xs tabular-nums text-foreground hover:bg-surface-3 transition-colors"
                    >
                      <Eye className="size-3.5" />
                      {isPreviewing ? "Close Preview" : "Preview"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(post.id)}
                      disabled={isActing}
                      className="inline-flex items-center gap-1 rounded-panel bg-ok px-3.5 py-1.5 text-xs font-semibold text-on-solid hover:bg-ok transition-colors disabled:opacity-50"
                    >
                      {isActing ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="size-3.5" />
                      )}
                      Approve & Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingPost(post);
                        setRejectNote("");
                      }}
                      disabled={isActing}
                      className="inline-flex items-center gap-1 rounded-panel border border-bad/30 bg-bad/10 px-3 py-1.5 text-xs font-semibold text-bad hover:bg-bad/20 transition-colors disabled:opacity-50"
                    >
                      <XCircle className="size-3.5" />
                      Reject
                    </button>
                  </div>
                </div>

                {/* Expanded Markdown Preview */}
                {isPreviewing && (
                  <div className="rounded-panel border border-border bg-surface-3 p-6 max-h-[500px] overflow-y-auto space-y-4">
                    <div className="text-xs tabular-nums text-fg-subtle border-b border-border pb-2">
                      Full Article Markdown Preview:
                    </div>
                    <MarkdownRenderer content={post.content} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Note Dialog Modal */}
      {rejectingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-panel border border-border bg-surface p-6 space-y-4">
            <div>
              <h4 className="text-base font-bold text-foreground flex items-center gap-2">
                <AlertCircle className="size-4 text-bad" />
                Reject Post: &quot;{rejectingPost.title}&quot;
              </h4>
              <p className="text-xs text-fg-muted mt-1">
                Provide feedback to the author explaining what needs to be revised before publication.
              </p>
            </div>

            <form onSubmit={handleReject} className="space-y-4">
              <textarea
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="Explain the required revisions (e.g. Needs problem code explanation, formatting fixes...)"
                rows={4}
                required
                className="w-full rounded-panel border border-border bg-surface-2 p-3 text-xs text-foreground placeholder:text-fg-subtle focus:border-bad/50 focus:outline-none"
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectingPost(null)}
                  className="rounded-panel px-4 py-2 text-xs text-fg-muted hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoadingId === rejectingPost.id || !rejectNote.trim()}
                  className="rounded-panel bg-bad px-4 py-2 text-xs font-semibold text-on-solid hover:bg-bad disabled:opacity-50"
                >
                  {actionLoadingId === rejectingPost.id ? "Rejecting..." : "Send Rejection Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
