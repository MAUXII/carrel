import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { googleCalendarUrl, monthGrid, outlookCalendarUrl, shift, shiftMonth, startOfWeek } from "@/lib/calendar"
import { zonedDateKey } from "@/lib/dates"
import type { CalendarItem } from "@/server/services/calendar"

const VIEWS = [
  ["agenda", "Agenda"],
  ["week", "Week"],
  ["month", "Month"],
] as const

export type CalendarView = (typeof VIEWS)[number][0]

export function CalendarBoard({
  view,
  anchor,
  timeZone,
  weekStart,
  items,
}: {
  view: CalendarView
  anchor: string
  timeZone: string
  weekStart: number
  items: CalendarItem[]
}) {
  const prev = view === "month" ? shiftMonth(anchor, -1) : shift(anchor, view === "week" ? -7 : -14)
  const next = view === "month" ? shiftMonth(anchor, 1) : shift(anchor, view === "week" ? 7 : 14)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Calendar view" className="flex gap-1">
          {VIEWS.map(([value, label]) => (
            <Link
              key={value}
              href={href(value, anchor)}
              aria-current={value === view ? "page" : undefined}
              className={buttonVariants({ variant: value === view ? "primary" : "light", size: "sm" })}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex gap-2">
          <Link href={href(view, prev)} className={buttonVariants({ variant: "light", size: "sm" })}>Previous</Link>
          <Link href={href(view, next)} className={buttonVariants({ variant: "light", size: "sm" })}>Next</Link>
        </div>
      </div>
      {view === "agenda" ? <Agenda items={items} timeZone={timeZone} anchor={anchor} /> : null}
      {view === "week" ? <Week items={items} timeZone={timeZone} anchor={anchor} weekStart={weekStart} /> : null}
      {view === "month" ? <Month items={items} timeZone={timeZone} anchor={anchor} weekStart={weekStart} /> : null}
    </div>
  )
}

function href(view: string, date: string) {
  return `/calendar?view=${view}&date=${date}`
}

function Agenda({ items, timeZone, anchor }: { items: CalendarItem[]; timeZone: string; anchor: string }) {
  const end = shift(anchor, 21)
  const visible = items.filter((item) => {
    const key = zonedDateKey(new Date(item.startsAt), timeZone)
    return key >= shift(anchor, -1) && key <= end
  })
  if (!visible.length) {
    return <Card className="py-8 text-center text-md text-[var(--text-secondary-alpha)]">Nothing scheduled in these three weeks.</Card>
  }
  const groups = new Map<string, CalendarItem[]>()
  for (const item of visible) {
    const key = zonedDateKey(new Date(item.startsAt), timeZone)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return (
    <div className="flex flex-col gap-4">
      {[...groups.entries()].map(([key, group]) => (
        <section key={key} aria-labelledby={`day-${key}`} className="flex flex-col gap-2">
          <h2 id={`day-${key}`} className="text-sm font-medium text-[var(--text-muted)]">{dayLabel(key)}</h2>
          <ul className="flex flex-col gap-2">
            {group.map((item) => (
              <li key={`${item.source}-${item.id}`}><EventCard item={item} timeZone={timeZone} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Week({ items, timeZone, anchor, weekStart }: { items: CalendarItem[]; timeZone: string; anchor: string; weekStart: number }) {
  const start = startOfWeek(anchor, weekStart)
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i))
  return (
    <div className="grid gap-2 md:grid-cols-7">
      {days.map((day) => (
        <section key={day} aria-label={dayLabel(day)} className="flex min-h-36 flex-col gap-2 rounded-[var(--r-card)] border border-[var(--divider)] p-2">
          <h2 className="text-sm font-medium">{dayLabel(day)}</h2>
          <DayItems items={items} day={day} timeZone={timeZone} />
        </section>
      ))}
    </div>
  )
}

function Month({ items, timeZone, anchor, weekStart }: { items: CalendarItem[]; timeZone: string; anchor: string; weekStart: number }) {
  const month = anchor.slice(0, 7)
  const days = monthGrid(anchor, weekStart)
  return (
    <div className="grid grid-cols-7 gap-px overflow-hidden rounded-[var(--r-card)] border border-[var(--divider)] bg-[var(--divider)]">
      {days.map((day) => (
        <section key={day} aria-label={day} className="flex min-h-24 flex-col gap-1 bg-[var(--bg-primary)] p-1.5">
          <h2 className={`text-xs ${day.startsWith(month) ? "" : "text-[var(--text-muted)]"}`}>{Number(day.slice(8))}</h2>
          <DayItems items={items} day={day} timeZone={timeZone} compact />
        </section>
      ))}
    </div>
  )
}

function DayItems({ items, day, timeZone, compact = false }: { items: CalendarItem[]; day: string; timeZone: string; compact?: boolean }) {
  const group = items.filter((item) => zonedDateKey(new Date(item.startsAt), timeZone) === day)
  if (!group.length) return null
  return (
    <ul className="flex flex-col gap-1">
      {group.map((item) => (
        <li key={`${item.source}-${item.id}`}>
          {compact ? (
            <Link href={item.href ?? "/calendar"} className="block truncate text-xs underline-offset-2 hover:underline">
              {item.title}
            </Link>
          ) : (
            <EventCard item={item} timeZone={timeZone} />
          )}
        </li>
      ))}
    </ul>
  )
}

function EventCard({ item, timeZone }: { item: CalendarItem; timeZone: string }) {
  const start = new Date(item.startsAt)
  const end = new Date(item.endsAt)
  const clock = item.allDay
    ? "All day"
    : new Intl.DateTimeFormat("en", { timeZone: item.timezone ?? timeZone, hour: "numeric", minute: "2-digit" }).format(start)
  const google = googleCalendarUrl({
    title: item.title,
    start,
    end,
    allDay: item.allDay,
    date: item.allDay ? zonedDateKey(start, timeZone) : undefined,
    details: item.url,
    location: item.location,
  })
  const outlook = outlookCalendarUrl({ title: item.title, start, end, details: item.url, location: item.location })
  return (
    <article className="rounded-[var(--r)] border border-[var(--divider)] px-3 py-2">
      <p className="text-md">
        {item.href ? (
          <Link href={item.href} className="underline-offset-4 hover:underline">{item.title}</Link>
        ) : (
          item.title
        )}
        {item.status === "cancelled" ? <span className="ml-2 text-sm text-[var(--text-muted)]">Cancelled</span> : null}
      </p>
      <p className="text-sm text-[var(--text-muted)]">
        {clock}
        {item.detail ? ` · ${item.detail}` : ""}
        {` · ${item.source}`}
      </p>
      <p className="mt-1 flex flex-wrap gap-3 text-sm">
        <a href={google} target="_blank" rel="noopener noreferrer" className="text-[var(--link)] underline underline-offset-4">Google</a>
        <a href={outlook} target="_blank" rel="noopener noreferrer" className="text-[var(--link)] underline underline-offset-4">Outlook</a>
        {item.source === "interview" ? (
          <a href={`/calendar/event/${item.id}`} className="text-[var(--link)] underline underline-offset-4">.ics</a>
        ) : null}
      </p>
    </article>
  )
}

function dayLabel(key: string) {
  const [year, month, day] = key.split("-").map(Number) as [number, number, number]
  return new Intl.DateTimeFormat("en", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(
    new Date(Date.UTC(year, month - 1, day)),
  )
}
