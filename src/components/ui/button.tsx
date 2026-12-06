import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * Button — Luma spec: /style-guide/button (lux-button).
 * Heights 30/38/46 px (input heights), 1px border, weight 500, squircle radius,
 * transition all .3s standard easing, focus = 2px outline in the variant color.
 */
const buttonVariants = cva(
  [
    "squircle inline-flex shrink-0 items-center justify-center gap-[var(--btn-gap)] whitespace-nowrap select-none",
    "h-[var(--btn-h)] px-[var(--btn-px)] text-[length:var(--btn-fs)] leading-[1.5] font-medium",
    "rounded-[var(--r)] border border-transparent outline-offset-2",
    "transition-[background-color,border-color,color,box-shadow,opacity] duration-300 ease-standard",
    "disabled:cursor-not-allowed disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1em]",
  ].join(" "),
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--button-primary-bg)] border-[var(--button-primary-bg)] text-[var(--button-primary-fg)] hover:bg-[var(--button-primary-hover-bg)] hover:border-[var(--button-primary-hover-bg)] focus-visible:outline-[var(--button-primary-bg)]",
        secondary:
          "bg-[var(--button-secondary-bg)] border-[var(--button-secondary-bg)] text-white hover:bg-[var(--button-secondary-hover-bg)] hover:border-[var(--button-secondary-hover-bg)] focus-visible:outline-[var(--button-secondary-bg)]",
        light:
          "bg-[var(--button-light-bg)] text-[var(--button-light-fg)] hover:bg-[var(--button-light-hover-bg)] hover:text-[var(--button-light-hover-fg)] focus-visible:outline-[var(--button-light-fg)] aria-expanded:bg-[var(--button-light-hover-bg)] aria-expanded:text-[var(--button-light-hover-fg)]",
        outline:
          "border-[var(--text-primary)] text-[var(--text-primary)] hover:bg-[var(--opacity-4)] focus-visible:outline-[var(--text-primary)]",
        naked:
          "text-[var(--text-secondary-alpha)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-[var(--text-primary)]",
        brand:
          "bg-[var(--brand)] border-[var(--brand)] text-[var(--brand-fg)] hover:bg-[var(--brand-hover)] hover:border-[var(--brand-hover)] focus-visible:outline-[var(--brand)]",
        error:
          "bg-[var(--error-solid)] border-[var(--error-solid)] text-white hover:brightness-90 focus-visible:outline-[var(--error-solid)]",
        link:
          "h-auto px-0 border-0 text-[var(--link)] underline-offset-4 hover:underline focus-visible:outline-[var(--link)]",
      },
      size: {
        sm: "[--btn-h:1.875rem] [--btn-px:0.625rem] [--btn-fs:0.875rem] [--btn-gap:0.375rem]",
        md: "[--btn-h:2.375rem] [--btn-px:0.875rem] [--btn-fs:1rem] [--btn-gap:0.5rem]",
        lg: "[--btn-h:2.875rem] [--btn-px:1.125rem] [--btn-fs:1.125rem] [--btn-gap:0.5rem]",
      },
      shape: {
        default: "",
        round: "rounded-full [corner-shape:round]",
        icon: "aspect-square px-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md", shape: "default" },
  }
)

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }

function Button({ className, variant, size, shape, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button"
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "primary"}
      className={cn(buttonVariants({ variant, size, shape }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants, type ButtonProps }
