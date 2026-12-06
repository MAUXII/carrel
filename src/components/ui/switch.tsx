"use client"

import * as React from "react"
import { cn } from "cn"
import { Switch as SwitchPrimitive } from "radix-ui"

/**
 * Switch — Luma spec: lux-toggle. Track 38×24 (sm 32×18, lg 44×28), 2px gap,
 * white thumb with shadow-xs, off = opacity-16, on = ink; transition .3s standard.
 */
const sizes = {
  sm: "[--tw:2rem] [--th:1.125rem]",
  md: "[--tw:2.375rem] [--th:1.5rem]",
  lg: "[--tw:2.75rem] [--th:1.75rem]",
} as const

function Switch({
  className,
  size = "md",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & { size?: keyof typeof sizes }) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        sizes[size],
        "peer relative inline-flex h-[var(--th)] w-[var(--tw)] shrink-0 items-center rounded-full bg-[var(--toggle-bg)] p-0.5 transition-colors duration-300 ease-standard data-[state=checked]:bg-[var(--toggle-active-bg)] disabled:cursor-not-allowed disabled:bg-[var(--toggle-disabled-bg)]",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-[calc(var(--th)-0.25rem)] rounded-full bg-white shadow-xs transition-transform duration-300 ease-standard data-[state=checked]:translate-x-[calc(var(--tw)-var(--th))] dark:data-[state=checked]:bg-[var(--ink)]"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
