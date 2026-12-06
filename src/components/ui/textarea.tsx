import * as React from "react"
import { cn } from "cn"
import { inputBase } from "./input"

/** Textarea — Luma spec: lux-input textarea. Padding .375rem .75rem, line-height 1.5. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(inputBase, "min-h-24 px-3 py-1.5 text-md leading-[1.5] resize-y", className)}
      {...props}
    />
  )
}

export { Textarea }
