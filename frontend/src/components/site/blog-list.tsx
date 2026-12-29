"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { AutomatonArt } from "@/components/effects/automaton-art";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { TagPill } from "@/components/ui/pill";
import { hueFor } from "@/lib/hues";
import { formatServerTimestamp } from "@/lib/utils";

export interface PostSummary {
  id: number;
  slug: string;
  title: string;
  authorName: string;
  date: string;
  readMinutes: number;
  commentCount: number;
  tags: string[];
  /** The whole post without its Markdown, so search covers it. */
  text: string;
}

const EXCERPT = 200;

export function BlogList({ posts }: { posts: PostSummary[] }) {
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("");
  const tags = useMemo(() => [...new Set(posts.flatMap((p) => p.tags))].sort(), [posts]);

  const q = search.trim().toLowerCase();
  const shown = posts.filter(
    (p) =>
      (!tag || p.tags.includes(tag)) &&
      (!q || [p.title, p.authorName, p.text].some((field) => field.toLowerCase().includes(q)))
  );

  if (posts.length === 0) {
    return (
      <Notice
        title="No posts yet"
        action={
          <Button asChild>
            <Link href="/blog/write">Write the first one</Link>
          </Button>
        }
      >
        An editorial for a problem you solved is a good place to start.
      </Notice>
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search posts"
            aria-label="Search posts"
            className="pl-9"
          />
        </div>
        {tags.length > 0 && (
          <Select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Topic" className="w-full sm:w-52">
            <option value="">All topics</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        )}
      </div>

      {shown.length === 0 ? (
        <Notice
          title="No posts match"
          className="mt-8"
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setTag("");
              }}
            >
              Clear search
            </Button>
          }
        />
      ) : (
        <ul className="mt-8 border-t border-hairline">
          {shown.map((post) => (
            <li
              key={post.id}
              data-hue={hueFor(post.slug)}
              className="group relative grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-5 border-b border-hairline py-7 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-9"
            >
              <AutomatonArt
                seed={post.slug}
                className="h-[4.5rem] w-full rounded-control border border-hairline transition-colors group-hover:border-hairline-strong sm:h-full sm:min-h-32 sm:rounded-panel"
              />
              <div className="max-w-[72ch] min-w-0">
                <h2 className="text-xl leading-snug font-bold text-balance">
                  <Link href={`/blog/${post.slug}`} className="transition-colors group-hover:text-primary after:absolute after:inset-0">
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-1.5 line-clamp-2 text-body text-fg-muted text-pretty sm:line-clamp-none">
                  {post.text.length > EXCERPT ? `${post.text.slice(0, EXCERPT).replace(/\s+\S*$/, "")}…` : post.text}
                </p>
                <p className="mt-2.5 text-meta text-fg-muted">
                  <span className="font-semibold text-foreground">{post.authorName}</span>,{" "}
                  {formatServerTimestamp(post.date, { day: "numeric", month: "short", year: "numeric" })}.{" "}
                  {post.readMinutes} min read
                  {post.commentCount > 0 && `, ${post.commentCount} ${post.commentCount === 1 ? "comment" : "comments"}`}
                </p>
                {post.tags.length > 0 && (
                  <p className="mt-3 flex flex-wrap gap-1.5">
                    {post.tags.map((t) => (
                      <TagPill key={t}>{t}</TagPill>
                    ))}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
