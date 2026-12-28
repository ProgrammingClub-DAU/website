"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

const NAMES: Record<string, string> = { cpp: "C++", c: "C", py: "Python", python: "Python", java: "Java", js: "JavaScript", ts: "TypeScript" };

/** A block of code, with its language and a copy button. */
export function CodeBlock({ children, className }: { children: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const code = children.replace(/\n$/, "");
  const language = className?.match(/language-(\S+)/)?.[1] ?? "";

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-6 overflow-hidden rounded-panel border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-hairline py-1 pr-1.5 pl-4 text-meta text-fg-muted">
        <span>{NAMES[language] ?? (language || "Code")}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 font-medium transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          {copied ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-meta leading-6" tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
