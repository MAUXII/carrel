import { stamp } from "./ics"

/** Google's template URL. Times are UTC. All-day uses a date span. */
export function googleCalendarUrl(input: {
  title: string
  start: Date
  end: Date
  allDay?: boolean
  date?: string
  details?: string | null
  location?: string | null
}) {
  const params = new URLSearchParams({ action: "TEMPLATE", text: input.title })
  if (input.allDay && input.date) {
    const end = nextDate(input.date)
    params.set("dates", `${input.date.replaceAll("-", "")}/${end.replaceAll("-", "")}`)
  } else {
    params.set("dates", `${stamp(input.start)}/${stamp(input.end)}`)
  }
  if (input.details) params.set("details", input.details)
  if (input.location) params.set("location", input.location)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/** Outlook on the web compose link. */
export function outlookCalendarUrl(input: { title: string; start: Date; end: Date; details?: string | null; location?: string | null }) {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: input.title,
    startdt: input.start.toISOString(),
    enddt: input.end.toISOString(),
  })
  if (input.details) params.set("body", input.details)
  if (input.location) params.set("location", input.location)
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`
}

function nextDate(key: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) throw new Error("bad date")
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1))
  return date.toISOString().slice(0, 10)
}

/** Monday-or-Sunday week containing `key`. weekStart is 0 (Sunday) … 6 (Saturday). */
export function startOfWeek(key: string, weekStart: number) {
  const date = civil(key)
  const weekday = date.getUTCDay()
  const delta = (weekday - weekStart + 7) % 7
  date.setUTCDate(date.getUTCDate() - delta)
  return date.toISOString().slice(0, 10)
}

/** Six weeks starting on weekStart, covering the month of `key`. */
export function monthGrid(key: string, weekStart: number) {
  const date = civil(key)
  const first = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`
  const start = startOfWeek(first, weekStart)
  return Array.from({ length: 42 }, (_, i) => shift(start, i))
}

export function shift(key: string, days: number) {
  const date = civil(key)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function shiftMonth(key: string, months: number) {
  const date = civil(key)
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + months)
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  date.setUTCDate(Math.min(day, last))
  return date.toISOString().slice(0, 10)
}

function civil(key: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) throw new Error("bad date")
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
}
