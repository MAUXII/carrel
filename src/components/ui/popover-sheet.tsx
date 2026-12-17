"use client"

import * as React from "react"
import { cn } from "cn"
import { Dialog as D, Popover as P } from "radix-ui"

/** True below the `sm` breakpoint. Server render and first paint assume desktop. */
export function useIsMobile() {
  return React.useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(max-width: 639px)")
      mq.addEventListener("change", onChange)
      return () => mq.removeEventListener("change", onChange)
    },
    () => window.matchMedia("(max-width: 639px)").matches,
    () => false
  )
}

/** Luma lux-menu surface shared by Select and DatePicker. */
export const menuSurface =
  "rounded-[0.5rem] border border-[var(--opacity-4)] bg-[var(--bg-menu)] text-[var(--text-primary)] shadow-sm backdrop-blur-[16px]"

const menuMotion =
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1 motion-reduce:animate-none"

/**
 * A popover on desktop and a bottom sheet on phones, so touch targets stay large.
 * The trigger must forward refs (a button).
 */
export function PopoverSheet({
  open,
  onOpenChange,
  trigger,
  title,
  align = "start",
  className,
  onOpenAutoFocus,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: React.ReactElement
  title: string
  align?: "start" | "center" | "end"
  className?: string
  onOpenAutoFocus?: (e: Event) => void
  children: React.ReactNode
}) {
  const mobile = useIsMobile()
  if (mobile) {
    return (
      <D.Root open={open} onOpenChange={onOpenChange}>
        <D.Trigger asChild>{trigger}</D.Trigger>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/30 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
          <D.Content
            aria-describedby={undefined}
            onOpenAutoFocus={onOpenAutoFocus}
            className={cn(
              "fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[var(--r-lg)] bg-[var(--bg-modal)] pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[var(--text-primary)] shadow-modal outline-none",
              "data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom duration-200 motion-reduce:animate-none"
            )}
          >
            <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-[var(--opacity-16)]" />
            <D.Title className="px-5 pt-2 pb-2 text-md font-semibold">{title}</D.Title>
            <div className={cn("min-h-0 flex-1 overflow-y-auto px-2", className)}>{children}</div>
          </D.Content>
        </D.Portal>
      </D.Root>
    )
  }
  return (
    <P.Root open={open} onOpenChange={onOpenChange}>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal>
        <P.Content
          align={align}
          sideOffset={6}
          collisionPadding={12}
          aria-label={title}
          onOpenAutoFocus={onOpenAutoFocus}
          className={cn("z-50 outline-none", menuSurface, menuMotion, className)}
        >
          {children}
        </P.Content>
      </P.Portal>
    </P.Root>
  )
}

/**
 * Carries a custom control's value into a native form: submitted with FormData, checked by
 * `required`, restored on form reset. Visually hidden but focusable, so the browser can point at it.
 */
export function FormValue({
  name,
  value,
  required,
  onReset,
  onInvalidFocus,
}: {
  name?: string
  value: string
  required?: boolean
  onReset: () => void
  onInvalidFocus: () => void
}) {
  const ref = React.useRef<HTMLInputElement>(null)
  const reset = React.useEffectEvent(onReset)
  React.useEffect(() => {
    const form = ref.current?.form
    if (!form) return
    const handler = () => reset()
    form.addEventListener("reset", handler)
    return () => form.removeEventListener("reset", handler)
  }, [])
  if (!name && !required) return null
  return (
    <input
      ref={ref}
      name={name}
      value={value}
      required={required}
      onChange={() => {}}
      onFocus={onInvalidFocus}
      tabIndex={-1}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0"
    />
  )
}
