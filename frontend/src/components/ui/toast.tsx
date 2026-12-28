"use client";

import { useEffect } from "react";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { create } from "zustand";

/**
 * Short messages about something the person just did.
 *
 * They sit in the corner of the screen, so the result of an action is visible
 * wherever the page is scrolled to. Errors stay until dismissed; the rest leave
 * on their own.
 */
interface ToastItem {
  id: number;
  tone: "ok" | "bad";
  text: string;
}

const useToasts = create<{ items: ToastItem[] }>(() => ({ items: [] }));
let nextId = 1;

function push(tone: ToastItem["tone"], text: string) {
  useToasts.setState((s) => ({ items: [...s.items.slice(-2), { id: nextId++, tone, text }] }));
}

function dismiss(id: number) {
  useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) }));
}

export const toast = {
  success: (text: string) => push("ok", text),
  error: (text: string) => push("bad", text),
};

const VISIBLE_MS = 5000;

export function Toaster() {
  const items = useToasts((s) => s.items);
  return (
    // popover-level z-index: above drawers and dialogs that are ordinary elements.
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[90] flex flex-col items-end gap-2 sm:left-auto sm:w-96">
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  );
}

function ToastCard({ item }: { item: ToastItem }) {
  useEffect(() => {
    if (item.tone === "bad") return;
    const timer = window.setTimeout(() => dismiss(item.id), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [item]);

  const Icon = item.tone === "ok" ? CheckCircle2 : CircleAlert;
  return (
    <div
      role={item.tone === "bad" ? "alert" : "status"}
      className="pointer-events-auto flex w-full animate-in items-start gap-3 rounded-panel border border-border bg-surface-2 p-3.5 text-sm text-foreground shadow-float duration-200 slide-in-from-bottom-2 fade-in"
    >
      <Icon className={item.tone === "ok" ? "mt-0.5 size-4 shrink-0 text-ok" : "mt-0.5 size-4 shrink-0 text-bad"} aria-hidden />
      <p className="min-w-0 flex-1 break-words">{item.text}</p>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Dismiss"
        className="-m-1 rounded-control p-1 text-fg-muted hover:text-foreground"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
