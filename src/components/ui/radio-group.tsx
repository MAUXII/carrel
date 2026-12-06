"use client"

import * as React from "react"
import { cn } from "cn"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

/** Radio — Luma spec: lux-radio. 20px circle, 2px border; checked = ink fill with 8px bg-colored dot. */
function RadioGroup({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return <RadioGroupPrimitive.Root data-slot="radio-group" className={cn("grid gap-3", className)} {...props} />
}

function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "relative size-5 shrink-0 rounded-full border-2 border-[var(--checkbox-border)] bg-[var(--bg-primary)] transition-colors duration-200 ease-standard hover:border-[var(--text-secondary)] data-[state=checked]:border-transparent data-[state=checked]:bg-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="absolute inset-0 grid place-content-center">
        <span className="size-2 rounded-full bg-[var(--bg-primary)]" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  )
}

export { RadioGroup, RadioGroupItem }
