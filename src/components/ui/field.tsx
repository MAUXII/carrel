import * as React from "react"
import { cn } from "cn"
import { Label } from "./label"

/** Field — label (21px) + 6px gap + control + optional error text (14px, error color). */
function Field({
  label,
  htmlFor,
  error,
  description,
  hideLabel = false,
  className,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  description?: string
  hideLabel?: boolean
  className?: string
  children: React.ReactNode
}) {
  const descId = description && !error ? `${htmlFor}-desc` : undefined
  const errId = error ? `${htmlFor}-error` : undefined
  return (
    <div data-slot="field" className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor} className={hideLabel ? "sr-only" : undefined}>{label}</Label>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            "aria-invalid": error ? true : undefined,
            "aria-describedby": [descId, errId].filter(Boolean).join(" ") || undefined,
          })
        : children}
      {description && !error ? (
        <p id={descId} className="text-sm text-[var(--text-muted)]">{description}</p>
      ) : null}
      {error ? (
        <p id={errId} className="text-sm text-[var(--error-text)]">{error}</p>
      ) : null}
    </div>
  )
}

export { Field }
