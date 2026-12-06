import * as React from "react"
import { cn } from "cn"

/**
 * Input — Luma spec: /style-guide/input (lux-input).
 * 38px tall, padding 10px 14px, 16px text, 8px radius (round, not squircle),
 * 1px border; hover border tertiary-alpha; focus border primary text; no ring/shadow.
 */
const inputBase =
  "w-full min-w-0 rounded-[0.5rem] border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] outline-none transition-[border-color,background-color] duration-300 ease-standard placeholder:text-[var(--text-placeholder)] hover:border-[var(--input-hover-border)] focus:border-[var(--input-focus-border)] focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-[var(--bg-disabled)] disabled:hover:border-[var(--input-border)] aria-invalid:border-[var(--error)]"

const inputSizes = {
  sm: "h-[1.875rem] px-2.5 text-sm",
  md: "h-[2.375rem] px-3.5 text-md",
  lg: "h-[2.875rem] px-4 text-lg",
} as const

type InputProps = Omit<React.ComponentProps<"input">, "size"> & { size?: keyof typeof inputSizes }

function Input({ className, size = "md", ...props }: InputProps) {
  return <input data-slot="input" className={cn(inputBase, inputSizes[size], className)} {...props} />
}

export { Input, inputBase, type InputProps }
