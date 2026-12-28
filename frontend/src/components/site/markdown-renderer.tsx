import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

import { CodeBlock } from "@/components/site/code-block";
import { rehypeHeadingIds } from "@/lib/rehype-heading-ids";
import { cn } from "@/lib/utils";

/**
 * A post's Markdown, with tables, maths and code.
 *
 * Has no "use client", so a published post is turned into HTML on the server and
 * readers never download the Markdown and maths libraries. The editor's preview
 * imports the same component into the browser.
 *
 * The page's own title is the only h1, so a post's "# Heading" becomes an h2.
 */
export function MarkdownRenderer({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn("max-w-none text-base leading-7 text-foreground [&>:first-child]:mt-0", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeHeadingIds, rehypeKatex]}
        components={{
          h1: ({ id, children }) => <h2 id={id} className="scroll-mt-24 mt-10 mb-3 text-2xl leading-tight font-bold">{children}</h2>,
          h2: ({ id, children }) => <h3 id={id} className="scroll-mt-24 mt-9 mb-3 text-xl leading-snug font-bold">{children}</h3>,
          h3: ({ id, children }) => <h4 id={id} className="scroll-mt-24 mt-7 mb-2 text-lead font-bold">{children}</h4>,
          p: ({ children }) => <p className="my-4 text-pretty">{children}</p>,
          a: ({ href, children }) => {
            const isExternal = href?.startsWith("http");
            return (
              <a
                href={href}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noreferrer noopener" : undefined}
                className="font-medium text-primary underline underline-offset-4 hover:decoration-2"
              >
                {children}
              </a>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="my-5 border-l-3 border-primary pl-5 text-fg-muted">
              {children}
            </blockquote>
          ),
          ul: ({ children }) => (
            <ul className="my-4 list-disc space-y-1.5 pl-6">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-4 list-decimal space-y-1.5 pl-6">
              {children}
            </ol>
          ),
          table: ({ children }) => (
            <div className="my-6 overflow-x-auto rounded-panel border border-border">
              <table className="w-full text-left text-sm">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border bg-surface-2 px-3 py-2.5 font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-hairline px-3 py-2.5">
              {children}
            </td>
          ),
          code: ({ className, children, ...props }) => {
            const isInline = !className;
            if (isInline) {
              return (
                <code
                  className="rounded-sm bg-surface-3 px-1.5 py-0.5 font-mono text-[0.9em]"
                  {...props}
                >
                  {children}
                </code>
              );
            }
            return <CodeBlock className={className}>{String(children)}</CodeBlock>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
