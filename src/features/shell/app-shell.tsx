"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "cn"
import { MoreHorizontal, Search } from "lucide-react"
import { Mascot } from "@/components/mascot/mascot"
import { Kbd } from "@/components/ui/kbd"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { QuickAddProvider } from "@/features/inbox/quick-add"
import { CommandPaletteProvider, useCommandPalette } from "./command-palette"
import { UserMenu } from "./user-menu"
import { isActive, primaryNav, settingsNav, type NavItem } from "./nav"

type ShellUser = { name: string; email: string | null }
type Props = { userPromise: Promise<ShellUser>; children: React.ReactNode }

export function AppShell({ userPromise, children }: Props) {
  const user = userPromise
  return (
    <QuickAddProvider>
    <CommandPaletteProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-[var(--r)] bg-[var(--bg-primary)] px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:outline-2"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        <Sidebar user={user} />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileTopBar user={user} />
          <main id="main" tabIndex={-1} className="flex-1 pb-24 outline-none md:pb-0">
            {children}
          </main>
        </div>
        <MobileTabBar />
      </div>
    </CommandPaletteProvider>
    </QuickAddProvider>
  )
}

/** Reads the pathname inside Suspense: on dynamic routes it is runtime data (Cache Components). */
function ReadPathname({ render }: { render: (pathname: string) => React.ReactNode }) {
  return render(usePathname())
}

function WithPathname({ render }: { render: (pathname: string) => React.ReactNode }) {
  return (
    <React.Suspense fallback={render("")}>
      <ReadPathname render={render} />
    </React.Suspense>
  )
}

function Sidebar({ user }: { user: Promise<ShellUser> }) {
  const palette = useCommandPalette()
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-4 border-r border-[var(--divider)] bg-[var(--bg-secondary)] px-3 py-4 print:hidden md:flex">
      <Link href="/today" className="flex items-center gap-2 px-2 text-md font-semibold">
        <Mascot size={26} />
        Carrel
      </Link>
      <button
        type="button"
        onClick={palette.open}
        className="squircle flex h-[2.125rem] items-center gap-2 rounded-[var(--r)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] px-2.5 text-sm text-[var(--text-muted)] outline-offset-2 transition-colors duration-300 hover:border-[var(--border-primary)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]"
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="flex-1 truncate text-left">Jump to…</span>
        <Kbd>Ctrl K</Kbd>
      </button>
      <WithPathname
        render={(pathname) => (
          <nav aria-label="Primary" className="flex flex-col gap-0.5">
            {primaryNav.map((item) => (
              <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} />
            ))}
          </nav>
        )}
      />
      <div className="mt-auto flex flex-col gap-0.5">
        <WithPathname render={(pathname) => <SidebarLink item={settingsNav} active={isActive(pathname, settingsNav.href)} />} />
        <div className="mt-2 border-t border-[var(--divider)] pt-2">
          <React.Suspense fallback={<div className="h-11" aria-hidden="true" />}>
            <AccountMenu user={user} />
          </React.Suspense>
        </div>
      </div>
    </aside>
  )
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "squircle relative flex h-8 items-center gap-2.5 rounded-[var(--r)] px-2 text-sm outline-offset-2 transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]",
        active
          ? "bg-[var(--bg-hover)] font-medium text-[var(--text-primary)]"
          : "text-[var(--text-secondary-alpha)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      )}
    >
      {active ? <span aria-hidden="true" className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-full bg-[var(--brand)]" /> : null}
      <Icon className={cn("size-4", active ? "text-[var(--brand)]" : "text-[var(--text-tertiary-alpha)]")} aria-hidden="true" />
      {item.label}
    </Link>
  )
}

function MobileTopBar({ user }: { user: Promise<ShellUser> }) {
  const palette = useCommandPalette()
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--divider)] bg-[var(--bg-menu)] px-3 backdrop-blur-[16px] print:hidden md:hidden">
      <Link href="/today" className="flex items-center gap-2 px-1 text-md font-semibold">
        <Mascot size={24} />
        Carrel
      </Link>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={palette.open}
          aria-label="Search or jump to"
          className="grid size-11 place-content-center rounded-full outline-offset-2 hover:bg-[var(--bg-hover)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]"
        >
          <Search className="size-5" aria-hidden="true" />
        </button>
        <div className="w-11">
          <React.Suspense fallback={<div className="size-11" aria-hidden="true" />}>
            <AccountMenu user={user} compact />
          </React.Suspense>
        </div>
      </div>
    </header>
  )
}

function AccountMenu({ user, compact }: { user: Promise<ShellUser>; compact?: boolean }) {
  const { name, email } = React.use(user)
  return <UserMenu name={name} email={email} compact={compact} />
}

const MOBILE_TABS = primaryNav.slice(0, 4)
const MOBILE_MORE = [...primaryNav.slice(4), settingsNav]

function MobileTabBar() {
  return <WithPathname render={(pathname) => <MobileTabBarView pathname={pathname} />} />
}

function MobileTabBarView({ pathname }: { pathname: string }) {
  const moreActive = MOBILE_MORE.some((i) => isActive(pathname, i.href))
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--divider)] bg-[var(--bg-menu)] pb-[env(safe-area-inset-bottom)] backdrop-blur-[16px] print:hidden md:hidden"
    >
      {MOBILE_TABS.map((item) => {
        const active = isActive(pathname, item.href)
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-14 flex-col items-center justify-center gap-0.5 text-xs outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]",
              active ? "font-medium text-[var(--text-primary)]" : "text-[var(--text-muted)]"
            )}
          >
            <Icon className={cn("size-5", active && "text-[var(--brand)]")} aria-hidden="true" />
            {item.label}
          </Link>
        )
      })}
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            "flex h-14 flex-col items-center justify-center gap-0.5 text-xs outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]",
            moreActive ? "font-medium text-[var(--text-primary)]" : "text-[var(--text-muted)]"
          )}
        >
          <MoreHorizontal className={cn("size-5", moreActive && "text-[var(--brand)]")} aria-hidden="true" />
          More
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-52">
          {MOBILE_MORE.map((item) => (
            <DropdownMenuItem key={item.href} asChild>
              <Link href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined}>
                <item.icon /> {item.label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  )
}
