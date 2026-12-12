"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "cn"

const items = [
  { href: "/demo", label: "Today" },
  { href: "/demo/inbox", label: "Inbox" },
  { href: "/demo/pipeline", label: "Pipeline" },
  { href: "/demo/calendar", label: "Calendar" },
]

export function DemoNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Demo sections" className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1 px-1">
        {items.map((item) => {
          const active = pathname === item.href
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center rounded-[var(--r)] px-3 text-md whitespace-nowrap outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]",
                  active
                    ? "bg-[var(--bg-hover)] font-medium text-[var(--text-primary)]"
                    : "text-[var(--text-secondary-alpha)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]",
                )}
              >
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
