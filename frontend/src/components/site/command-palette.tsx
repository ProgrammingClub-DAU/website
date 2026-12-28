"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const OPEN_EVENT = "open-command-palette";

/** Opens the search box from anywhere, such as the navbar's button. */
export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

// Fetched the first time it opens, so no page pays for it up front.
const CommandPaletteDialog = dynamic(
  () => import("@/components/site/command-palette-dialog").then((m) => m.CommandPaletteDialog),
  { ssr: false }
);

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);

  useEffect(() => {
    const show = () => {
      setUsed(true);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setUsed(true);
        setOpen((value) => !value);
      }
    };
    window.addEventListener(OPEN_EVENT, show);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_EVENT, show);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return used ? <CommandPaletteDialog open={open} onOpenChange={setOpen} /> : null;
}
