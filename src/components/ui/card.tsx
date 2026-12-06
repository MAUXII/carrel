import * as React from "react"
import { cn } from "cn"

/**
 * Card — Luma tokens: card radius .75rem (squircle 1.5rem), padding 1rem × 1.125rem,
 * bg card + 1px card border. Light mode adds shadow-xs so white-on-white cards read (derived).
 */
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "squircle rounded-[var(--r-card)] border border-[var(--border-card)] bg-[var(--bg-card)] px-[1.125rem] py-4 text-[var(--text-primary)] shadow-xs dark:shadow-none",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 data-slot="card-title" className={cn("text-md font-semibold leading-[1.5]", className)} {...props} />
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("text-sm text-[var(--text-secondary-alpha)]", className)} {...props} />
}

export { Card, CardTitle, CardDescription }
