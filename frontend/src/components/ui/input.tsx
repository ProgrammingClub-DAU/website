import * as React from "react"

import { cn } from "@/lib/utils"

/** The look every text field, select and textarea on the site shares. */
export const controlClass =
  "w-full min-w-0 rounded-control border border-input bg-surface px-3 text-sm text-foreground transition-colors placeholder:text-fg-subtle hover:border-hairline-strong focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-bad"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(controlClass, "h-10", className)} {...props} />
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(controlClass, "min-h-24 py-2 leading-6", className)} {...props} />
}

function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select data-slot="select" className={cn(controlClass, "h-10 pr-8", className)} {...props} />
}

export { Input, Textarea, Select }
