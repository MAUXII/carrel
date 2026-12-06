import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

/**
 * Pill — Luma spec: /style-guide/text "Pill". 24px tall, padding 5px 9px (outline 4px 8px + 1px border),
 * 14px/14px weight 500, fully round. Light variant = color at 13% alpha.
 * Adaptation: light-variant text uses AA-safe "-text" tones instead of the raw semantic color.
 */
const badgeVariants = cva(
  "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-[9px] text-sm leading-none font-medium whitespace-nowrap [&_svg]:size-3.5",
  {
    variants: {
      tone: {
        neutral: "bg-[var(--opacity-8)] text-[var(--text-secondary-alpha)]",
        success: "bg-[color-mix(in_srgb,var(--success)_13%,transparent)] text-[var(--success-text)]",
        warning: "bg-[color-mix(in_srgb,var(--warning)_13%,transparent)] text-[var(--warning-text)]",
        error: "bg-[color-mix(in_srgb,var(--error)_13%,transparent)] text-[var(--error-text)]",
        info: "bg-[color-mix(in_srgb,var(--info)_13%,transparent)] text-[var(--info-text)]",
      },
      variant: {
        light: "",
        outline: "bg-transparent border border-current px-2",
      },
    },
    defaultVariants: { tone: "neutral", variant: "light" },
  }
)

function Badge({ className, tone, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone, variant }), className)} {...props} />
}

export { Badge, badgeVariants }
