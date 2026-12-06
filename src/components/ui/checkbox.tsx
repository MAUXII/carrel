"use client"

import * as React from "react"
import { cn } from "cn"
import { Checkbox as CheckboxPrimitive } from "radix-ui"
import { CheckIcon } from "lucide-react"

/**
 * Checkbox — Luma spec: lux-checkbox. 20px box, 2px border, 6px radius,
 * hover border gray-70; checked = solid ink with 12px check scaling in (fast transition).
 */
function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer group/cb relative flex size-5 shrink-0 items-center justify-center rounded-[var(--r-checkbox)] border-2 border-[var(--checkbox-border)] bg-[var(--checkbox-bg)] text-[var(--checkbox-check)] transition-colors duration-200 ease-standard hover:border-[var(--checkbox-hover-border)] data-[state=checked]:border-transparent data-[state=checked]:bg-[var(--checkbox-checked-bg)] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-[var(--error)]",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        forceMount
        className="grid place-content-center opacity-0 scale-50 -rotate-45 transition-[opacity,transform] duration-200 ease-standard data-[state=checked]:opacity-100 data-[state=checked]:scale-100 data-[state=checked]:rotate-0"
      >
        <CheckIcon className="size-3" strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
