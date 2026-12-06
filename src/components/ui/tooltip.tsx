"use client"

import * as React from "react"
import { cn } from "cn"
import { Tooltip as T } from "radix-ui"

/** Tooltip — not measured in the Luma guide (hover-only). Derived: inverted ink surface, 13px, 6px radius, shadow-sm. */
const TooltipProvider = T.Provider
const Tooltip = T.Root
const TooltipTrigger = T.Trigger

function TooltipContent({ className, sideOffset = 6, children, ...props }: React.ComponentProps<typeof T.Content>) {
  return (
    <T.Portal>
      <T.Content
        sideOffset={sideOffset}
        className={cn(
          "z-50 max-w-64 rounded-[0.375rem] bg-[var(--text-primary)] px-2 py-1 text-xs font-medium text-[var(--bg-primary)] shadow-sm",
          "data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
          className
        )}
        {...props}
      >
        {children}
      </T.Content>
    </T.Portal>
  )
}

export { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent }
