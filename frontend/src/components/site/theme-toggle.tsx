"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import type { MouseEvent } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";

/**
 * Both icons are always rendered and CSS shows the right one, so the server's
 * HTML is correct in either theme and the button never pops in late.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();

  /** The new theme opens as a circle from the button, where the browser can do that. */
  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTheme(next);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const root = document.documentElement;
    root.style.setProperty("--theme-x", `${((box.left + box.width / 2) / window.innerWidth) * 100}%`);
    root.style.setProperty("--theme-y", `${((box.top + box.height / 2) / window.innerHeight) * 100}%`);
    root.dataset.themeChange = "";
    document
      .startViewTransition(() => flushSync(() => setTheme(next)))
      .finished.finally(() => delete root.dataset.themeChange);
  };

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={className}
      aria-label="Switch between light and dark"
      onClick={toggle}
    >
      <Sun className="hidden dark:block" aria-hidden />
      <Moon className="dark:hidden" aria-hidden />
    </Button>
  );
}
