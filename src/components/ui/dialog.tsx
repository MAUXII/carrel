"use client"

import * as React from "react"
import { cn } from "cn"
import { Dialog as D } from "radix-ui"
import { XIcon } from "lucide-react"

/**
 * Modal — Luma spec: lux-modal (regular). Max width 480px, bg secondary, radius 1rem (squircle 2rem),
 * shadow-modal. Header 44px: padding 11px 20px, opacity-4 bg, 1px divider, title 16px/600.
 * Body padding 16px 20px. Close: 24px round light button.
 */
const Dialog = D.Root
const DialogTrigger = D.Trigger
const DialogClose = D.Close

function DialogContent({
  className,
  title,
  children,
  ...props
}: React.ComponentProps<typeof D.Content> & { title: string }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/30 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
      <D.Content
        data-slot="dialog-content"
        className={cn(
          "squircle fixed top-[10vh] left-1/2 z-50 w-[calc(100%-40px)] max-w-[480px] -translate-x-1/2 overflow-hidden rounded-[var(--r-lg)] bg-[var(--bg-modal)] text-[var(--text-primary)] shadow-modal outline-none",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      >
        <div className="flex h-11 items-center justify-between border-b border-[var(--divider)] bg-[var(--opacity-4)] px-5">
          <D.Title className="text-md font-semibold">{title}</D.Title>
          <D.Close
            aria-label="Close"
            className="grid size-6 place-content-center rounded-full bg-[var(--button-light-bg)] text-[var(--button-light-fg)] transition-colors duration-300 hover:bg-[var(--button-light-hover-bg)] hover:text-[var(--button-light-hover-fg)]"
          >
            <XIcon className="size-3.5" />
          </D.Close>
        </div>
        <div className="px-5 py-4">{children}</div>
      </D.Content>
    </D.Portal>
  )
}

function DialogDescription({ className, ...props }: React.ComponentProps<typeof D.Description>) {
  return <D.Description className={cn("text-md text-[var(--text-secondary-alpha)]", className)} {...props} />
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mt-4 flex justify-end gap-2", className)} {...props} />
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogDescription, DialogFooter }
