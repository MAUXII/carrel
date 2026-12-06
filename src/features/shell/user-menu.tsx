"use client"

import * as React from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { cn } from "cn"
import { LogOut, Settings } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

export function UserMenu({ name, email, compact = false }: { name: string; email: string | null; compact?: boolean }) {
  const { theme, setTheme } = useTheme()
  const formRef = React.useRef<HTMLFormElement>(null)
  const initials = name.trim().slice(0, 1).toUpperCase() || "?"
  return (
    <>
      <form ref={formRef} action="/auth/sign-out" method="post" hidden />
      <DropdownMenu>
        <DropdownMenuTrigger
          // Compact shows only the avatar; otherwise the visible name stays in the accessible name (WCAG 2.5.3).
          aria-label={compact ? "Account menu" : undefined}
          className={cn(
            "squircle flex w-full min-w-0 items-center gap-2.5 rounded-[var(--r)] p-1.5 text-left outline-offset-2 transition-colors duration-300 hover:bg-[var(--bg-hover)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)] aria-expanded:bg-[var(--bg-hover)]",
            compact && "size-11 justify-center rounded-full p-0 [corner-shape:round]"
          )}
        >
          <Avatar size="sm">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          {compact ? null : (
            <span className="min-w-0 flex-1">
              <span className="sr-only">Account menu: </span>
              <span className="block truncate text-sm font-medium">{name}</span>
              {email ? <span className="block truncate text-xs text-[var(--text-muted)]">{email}</span> : null}
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-60">
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
            <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <Settings /> Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => formRef.current?.requestSubmit()}>
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
