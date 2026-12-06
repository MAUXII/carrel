/** Time-zone helpers built on Intl only (no date library). All instants are UTC Date objects. */

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number }

const formatters = new Map<string, Intl.DateTimeFormat>()
function formatter(timeZone: string) {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
    formatters.set(timeZone, f)
  }
  return f
}

export function zonedParts(instant: Date, timeZone: string): Parts {
  const out: Record<string, number> = {}
  for (const p of formatter(timeZone).formatToParts(instant)) {
    if (p.type !== "literal") out[p.type] = Number(p.value)
  }
  return { year: out.year, month: out.month, day: out.day, hour: out.hour, minute: out.minute, second: out.second }
}

/** Offset of `timeZone` from UTC at `instant`, in milliseconds (local − UTC). */
export function zoneOffsetMs(instant: Date, timeZone: string) {
  const p = zonedParts(instant, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000
}

/** UTC instant of local midnight for the calendar date y-m-d in `timeZone`. */
export function zonedMidnight(year: number, month: number, day: number, timeZone: string) {
  const guess = Date.UTC(year, month - 1, day)
  let instant = guess - zoneOffsetMs(new Date(guess), timeZone)
  // Re-check once: the offset can differ at the target instant around DST changes.
  instant = guess - zoneOffsetMs(new Date(instant), timeZone)
  return new Date(instant)
}

/** [start, end) of the local day containing `now` in `timeZone`. */
export function zonedDayRange(now: Date, timeZone: string) {
  const p = zonedParts(now, timeZone)
  const start = zonedMidnight(p.year, p.month, p.day, timeZone)
  const next = new Date(Date.UTC(p.year, p.month - 1, p.day + 1))
  const end = zonedMidnight(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), timeZone)
  return { start, end }
}

/** Local calendar date (YYYY-MM-DD) of `instant` in `timeZone`. */
export function zonedDateKey(instant: Date, timeZone: string) {
  const p = zonedParts(instant, timeZone)
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`
}

/** Parses YYYY-MM-DD into local midnight in `timeZone`; null when invalid. */
export function dateKeyToInstant(key: string, timeZone: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const check = new Date(Date.UTC(y, mo - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null
  return zonedMidnight(y, mo, d, timeZone)
}
