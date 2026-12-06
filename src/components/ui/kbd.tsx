import * as React from "react"
import { cn } from "cn"

/** Kbd — no Luma equivalent; derived from pill tokens (opacity-8 bg, 4px radius, mono 12px). */
function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--r-xs)] bg-[var(--opacity-8)] px-1 font-sans text-xxs font-medium text-[var(--text-secondary-alpha)]",
        className
      )}
      {...props}
    />
  )
}

export { Kbd }
