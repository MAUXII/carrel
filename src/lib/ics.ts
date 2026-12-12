import { zonedDateKey } from "./dates"

/**
 * A small RFC 5545 writer. Timed events are UTC (`Z`). All-day events are
 * VALUE=DATE with an exclusive end. No VTIMEZONE block: the instant is already
 * resolved, so a subscriber does not have to guess a daylight-saving rule.
 */

export type IcsStatus = "CONFIRMED" | "CANCELLED"

export type IcsEvent = {
  uid: string
  sequence: number
  start: Date
  end: Date
  allDay: boolean
  /** Civil start date YYYY-MM-DD. Required when allDay is true. */
  date?: string
  summary: string
  description?: string | null
  location?: string | null
  url?: string | null
  status: IcsStatus
}

const CRLF = "\r\n"

export function buildIcs(name: string, events: IcsEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Carrel//Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
  ]
  for (const event of events) lines.push(...eventLines(event))
  lines.push("END:VCALENDAR")
  return lines.map(fold).join(CRLF) + CRLF
}

function eventLines(event: IcsEvent) {
  const lines = [
    "BEGIN:VEVENT",
    `UID:${escapeText(event.uid)}`,
    `DTSTAMP:${stamp(new Date())}`,
    `SEQUENCE:${event.sequence}`,
    `STATUS:${event.status}`,
    `SUMMARY:${escapeText(event.summary)}`,
  ]
  if (event.allDay) {
    if (!event.date) throw new Error("all-day ICS event needs a date")
    lines.push(`DTSTART;VALUE=DATE:${event.date.replaceAll("-", "")}`)
    lines.push(`DTEND;VALUE=DATE:${addDays(event.date, 1).replaceAll("-", "")}`)
  } else {
    lines.push(`DTSTART:${stamp(event.start)}`)
    lines.push(`DTEND:${stamp(event.end)}`)
  }
  if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`)
  if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`)
  if (event.url) lines.push(`URL:${event.url}`)
  lines.push("END:VEVENT")
  return lines
}

/** UTC basic format YYYYMMDDTHHMMSSZ. */
export function stamp(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")
}

export function escapeText(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(",", "\\,").replaceAll(";", "\\;")
}

/** Next civil date. Operates on the YYYY-MM-DD label, not on an instant. */
export function addDays(key: string, days: number) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) throw new Error("bad date")
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  return date.toISOString().slice(0, 10)
}

/** Fold at 75 octets. Continuation lines start with a space, which counts. */
export function fold(line: string) {
  const bytes = Buffer.from(line, "utf8")
  if (bytes.length <= 75) return line
  const parts: Buffer[] = []
  let index = 0
  let room = 75
  while (index < bytes.length) {
    let end = Math.min(index + room, bytes.length)
    while (end > index && end < bytes.length && (bytes[end]! & 0xc0) === 0x80) end -= 1
    parts.push(bytes.subarray(index, end))
    index = end
    room = 74
  }
  return parts.map((part, i) => `${i === 0 ? "" : " "}${part.toString("utf8")}`).join(CRLF)
}

export type FeedEvent = {
  uid: string
  sequence: number
  starts_at: string
  ends_at: string
  all_day: boolean
  summary: string
  description: string | null
  location: string | null
  url: string | null
  status: IcsStatus
}

/** Turns the calendar_feed() JSON into an ICS document. `host` is the UID domain. */
export function feedToIcs(payload: { timezone: string; events: FeedEvent[] }, host: string, name = "Carrel") {
  return buildIcs(
    name,
    payload.events.map((event) => ({
      uid: `${event.uid}@${host}`,
      sequence: event.sequence,
      start: new Date(event.starts_at),
      end: new Date(event.ends_at),
      allDay: event.all_day,
      date: event.all_day ? zonedDateKey(new Date(event.starts_at), payload.timezone) : undefined,
      summary: event.summary,
      description: event.description,
      location: event.location,
      url: event.url,
      status: event.status,
    })),
  )
}
