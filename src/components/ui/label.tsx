"use client"

import * as React from "react"
import { cn } from "cn"
import { Label as LabelPrimitive } from "radix-ui"

/** Label — Luma spec: lux-input-label. 14px/21px, weight 500, secondary-alpha color. */
function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "text-sm leading-[1.5] font-medium text-[var(--text-secondary-alpha)] select-none peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Label }
