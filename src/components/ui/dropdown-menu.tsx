"use client"

import * as React from "react"
import { cn } from "cn"
import { DropdownMenu as M } from "radix-ui"
import { Check } from "lucide-react"

/**
 * Menu — Luma spec: lux-menu. Translucent bg (#fffd / rgba(35,35,35,.8)) with 16px backdrop blur,
 * 8px radius, shadow-sm, 1px opacity-4 border. Items: padding 6px 8px, 14px/21px, 4px radius,
 * hover/focus bg #95959522.
 */
const DropdownMenu = M.Root
const DropdownMenuTrigger = M.Trigger
const DropdownMenuGroup = M.Group

function DropdownMenuContent({ className, sideOffset = 6, ...props }: React.ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        className={cn(
          "z-50 min-w-56 overflow-hidden rounded-[0.5rem] border border-[var(--opacity-4)] bg-[var(--bg-menu)] p-1 text-[var(--text-primary)] shadow-sm backdrop-blur-[16px]",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      />
    </M.Portal>
  )
}

function DropdownMenuItem({
  className,
  tone = "default",
  ...props
}: React.ComponentProps<typeof M.Item> & { tone?: "default" | "error" }) {
  return (
    <M.Item
      data-slot="dropdown-menu-item"
      className={cn(
        "relative flex h-[1.875rem] cursor-pointer items-center gap-2 rounded-[0.25rem] px-2 text-sm leading-[1.5] outline-none select-none data-[highlighted]:bg-[var(--bg-hover)] data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:text-[var(--text-tertiary-alpha)]",
        tone === "error" && "text-[var(--error)] [&_svg]:text-[var(--error)]",
        className
      )}
      {...props}
    />
  )
}

const DropdownMenuRadioGroup = M.RadioGroup

function DropdownMenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof M.RadioItem>) {
  return (
    <M.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(
        "relative flex h-[1.875rem] cursor-pointer items-center gap-2 rounded-[0.25rem] pr-2 pl-7 text-sm leading-[1.5] outline-none select-none data-[highlighted]:bg-[var(--bg-hover)] [&_svg]:size-4 [&_svg]:text-[var(--text-tertiary-alpha)]",
        className
      )}
      {...props}
    >
      <span className="absolute left-2 grid size-4 place-content-center">
        <M.ItemIndicator>
          <Check className="!text-[var(--text-primary)]" />
        </M.ItemIndicator>
      </span>
      {children}
    </M.RadioItem>
  )
}

function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof M.Label>) {
  return <M.Label className={cn("px-2 pt-1.5 pb-1 text-xs font-medium text-[var(--text-muted)]", className)} {...props} />
}

function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof M.Separator>) {
  return <M.Separator className={cn("-mx-1 my-1 h-px bg-[var(--divider)]", className)} {...props} />
}

function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return <span className={cn("ml-auto text-xs text-[var(--text-muted)]", className)} {...props} />
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuGroup,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
}
