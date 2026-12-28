"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Opens a match from its code, or from a pasted link to it. */
export function JoinMatch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const code = value.trim().split("/").filter(Boolean).pop()?.toUpperCase() ?? "";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (code) router.push(`/compete/${encodeURIComponent(code)}`);
      }}
      className="flex items-start gap-2 self-center"
    >
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Match code or link"
        placeholder="Code or link"
        autoCapitalize="characters"
        autoComplete="off"
        className="max-w-64"
      />
      <Button type="submit" variant="outline" disabled={!code}>
        Open match
      </Button>
    </form>
  );
}
