/** Pure helpers for the date picker. Keys are "YYYY-MM-DD"; all math runs in UTC so no zone shifts a day. */

const KEY = /^(\d{4})-(\d{2})-(\d{2})$/

function toDate(key: string) {
  const m = KEY.exec(key)
  if (!m) throw new Error(`Invalid date key: ${key}`)
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
}

function toKey(d: Date) {
  return d.toISOString().slice(0, 10)
}

export function isDateKey(value: string) {
  const m = KEY.exec(value)
  if (!m) return false
  return toKey(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))) === value
}

export function parseDateKey(key: string) {
  const d = toDate(key)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

export function addDaysKey(key: string, days: number) {
  const d = toDate(key)
  d.setUTCDate(d.getUTCDate() + days)
  return toKey(d)
}

export function addMonthsKey(key: string, months: number) {
  const { year, month, day } = parseDateKey(key)
  const first = new Date(Date.UTC(year, month - 1 + months, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  first.setUTCDate(Math.min(day, last))
  return toKey(first)
}

/** Six Monday-first weeks covering the month (month is 1–12). */
export function monthGrid(year: number, month: number): string[][] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const offset = (first.getUTCDay() + 6) % 7
  const start = addDaysKey(toKey(first), -offset)
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDaysKey(start, w * 7 + d)))
}

/** Monday-first index 0–6. */
export function weekdayIndex(key: string) {
  return (toDate(key).getUTCDay() + 6) % 7
}

export function formatDateKey(key: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(toDate(key))
}

export function monthLabel(year: number, month: number) {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)))
}

export const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const
export const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const

/** "HH:MM" every 15 minutes; an off-step current value is kept in order. */
export function timeSteps(current?: string) {
  const steps: string[] = []
  for (let m = 0; m < 24 * 60; m += 15) steps.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`)
  if (current && /^\d{2}:\d{2}$/.test(current) && !steps.includes(current)) {
    steps.push(current)
    steps.sort()
  }
  return steps
}
