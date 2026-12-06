"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Command } from "cmdk"
import { Dialog as D, VisuallyHidden } from "radix-ui"
import { useTheme } from "next-themes"
import { Briefcase, Building2, LogOut, Monitor, Moon, Plus, Search, SunMedium, Upload, User } from "lucide-react"
import { primaryNav, settingsNav } from "./nav"
import { Kbd } from "@/components/ui/kbd"
import { useQuickAdd } from "@/features/inbox/quick-add"
import { search } from "@/features/search/actions"
import type { SearchHit } from "@/server/services/directory"

type Ctx = { open: () => void }
const PaletteContext = React.createContext<Ctx>({ open: () => {} })
export const useCommandPalette = () => React.useContext(PaletteContext)

/**
 * Command palette: search, Quick Add, navigation, theme and sign-out. Opens with Ctrl/Cmd+K.
 */
export function CommandPaletteProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  const router = useRouter()
  const { setTheme } = useTheme()
  const signOutRef = React.useRef<HTMLFormElement>(null)
  const quickAdd = useQuickAdd()
  const [query, setQuery] = React.useState("")
  const hits = useSearch(open ? query : "")

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const run = (fn: () => void) => () => {
    setOpen(false)
    fn()
  }

  const signOut = () => {
    setOpen(false)
    signOutRef.current?.requestSubmit()
  }

  const ctx = React.useMemo(() => ({ open: () => setOpen(true) }), [])

  return (
    <PaletteContext.Provider value={ctx}>
      {children}
      <form ref={signOutRef} action="/auth/sign-out" method="post" hidden />
      <D.Root
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (!o) setQuery("")
        }}
      >
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/30 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <D.Content
            className="squircle fixed top-[12vh] left-1/2 z-50 w-[calc(100%-32px)] max-w-[560px] -translate-x-1/2 overflow-hidden rounded-[var(--r-lg)] border border-[var(--opacity-4)] bg-[var(--bg-menu)] text-[var(--text-primary)] shadow-modal backdrop-blur-[16px] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
            aria-describedby={undefined}
          >
            <VisuallyHidden.Root>
              <D.Title>Command menu</D.Title>
            </VisuallyHidden.Root>
            <Command label="Command menu" loop className="flex flex-col">
              <div className="flex items-center gap-2 border-b border-[var(--divider)] px-4">
                <Search className="size-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                <Command.Input
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Search, go to, or type a command…"
                  className="h-12 w-full bg-transparent text-md outline-none placeholder:text-[var(--text-placeholder)]"
                />
                <Kbd>Esc</Kbd>
              </div>
              <Command.List className="max-h-[min(60vh,420px)] overflow-y-auto p-1.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[var(--text-muted)]">
                <Command.Empty className="px-3 py-6 text-center text-sm text-[var(--text-muted)]">
                  {hits.loading ? "Searching…" : "No matches."}
                </Command.Empty>
                {hits.items.length ? (
                  <Command.Group heading="Results">
                    {hits.items.map((hit) => (
                      <PaletteItem
                        key={`${hit.kind}-${hit.id}`}
                        value={`result ${hit.kind} ${hit.id} ${query}`}
                        onSelect={run(() => router.push(hrefFor(hit)))}
                        icon={hit.kind === "company" ? <Building2 /> : hit.kind === "contact" ? <User /> : <Briefcase />}
                      >
                        <span className="min-w-0 flex-1 truncate">{hit.title}</span>
                        {hit.subtitle ? <span className="max-w-[45%] truncate text-xs text-[var(--text-muted)]">{hit.subtitle}</span> : null}
                      </PaletteItem>
                    ))}
                  </Command.Group>
                ) : null}
                <Command.Group heading="Create">
                  <PaletteItem onSelect={run(quickAdd.open)} icon={<Plus />}>Add opportunity</PaletteItem>
                  <PaletteItem onSelect={run(() => router.push("/inbox/import"))} icon={<Upload />}>Import JSON</PaletteItem>
                </Command.Group>
                <Command.Group heading="Go to">
                  {[...primaryNav, settingsNav].map((item) => (
                    <PaletteItem key={item.href} onSelect={run(() => router.push(item.href))} icon={<item.icon />}>
                      {item.label}
                    </PaletteItem>
                  ))}
                </Command.Group>
                <Command.Group heading="Theme">
                  <PaletteItem onSelect={run(() => setTheme("light"))} icon={<SunMedium />}>Light theme</PaletteItem>
                  <PaletteItem onSelect={run(() => setTheme("dark"))} icon={<Moon />}>Dark theme</PaletteItem>
                  <PaletteItem onSelect={run(() => setTheme("system"))} icon={<Monitor />}>System theme</PaletteItem>
                </Command.Group>
                <Command.Group heading="Account">
                  <PaletteItem onSelect={signOut} icon={<LogOut />}>Sign out</PaletteItem>
                </Command.Group>
              </Command.List>
            </Command>
          </D.Content>
        </D.Portal>
      </D.Root>
    </PaletteContext.Provider>
  )
}

function hrefFor(hit: SearchHit) {
  if (hit.kind === "company") return `/companies/${hit.id}`
  if (hit.kind === "contact") return `/contacts/${hit.id}`
  return hit.application_id ? `/pipeline/${hit.application_id}` : "/inbox"
}

/** Debounced full-text search; stale responses are dropped. */
function useSearch(query: string) {
  const q = query.trim()
  const [result, setResult] = React.useState<{ q: string; items: SearchHit[] }>({ q: "", items: [] })
  React.useEffect(() => {
    if (q.length < 2) return
    let live = true
    const t = setTimeout(() => {
      search(q)
        .then((items) => live && setResult({ q, items }))
        .catch(() => live && setResult({ q, items: [] }))
    }, 180)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q])
  if (q.length < 2) return { items: [] as SearchHit[], loading: false }
  return { items: result.q === q ? result.items : [], loading: result.q !== q }
}

function PaletteItem({
  children,
  icon,
  onSelect,
  value,
}: {
  children: React.ReactNode
  icon: React.ReactNode
  onSelect: () => void
  value?: string
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex h-9 cursor-pointer items-center gap-2.5 rounded-[0.375rem] px-2 text-sm outline-none select-none data-[selected=true]:bg-[var(--bg-hover)] [&_svg]:size-4 [&_svg]:text-[var(--text-tertiary-alpha)]"
    >
      {icon}
      {children}
    </Command.Item>
  )
}
