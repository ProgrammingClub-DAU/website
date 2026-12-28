"use client";

import { Link2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

/** Copies the address of the page it is on. */
export function CopyLinkButton() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied.");
    } catch {
      toast.error("Could not copy the link. Copy it from the address bar instead.");
    }
  };
  return (
    <Button variant="ghost" size="sm" onClick={copy}>
      <Link2 aria-hidden /> Copy link
    </Button>
  );
}
