import { Building2, CalendarDays, FileText, Inbox, KanbanSquare, Settings, Sun, Users, type LucideIcon } from "lucide-react"

export type NavItem = { href: string; label: string; icon: LucideIcon; shortcut?: string }

/** D-03: seven primary sections + Settings. */
export const primaryNav: NavItem[] = [
  { href: "/today", label: "Today", icon: Sun, shortcut: "G T" },
  { href: "/inbox", label: "Inbox", icon: Inbox, shortcut: "G I" },
  { href: "/pipeline", label: "Pipeline", icon: KanbanSquare, shortcut: "G P" },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, shortcut: "G C" },
  { href: "/companies", label: "Companies", icon: Building2 },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/documents", label: "Documents", icon: FileText },
]

export const settingsNav: NavItem = { href: "/settings", label: "Settings", icon: Settings }

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}
