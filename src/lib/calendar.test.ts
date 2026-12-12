import { describe, expect, it } from "vitest"
import { googleCalendarUrl, monthGrid, outlookCalendarUrl, shift, startOfWeek } from "./calendar"

describe("calendar links", () => {
  it("builds a Google template in UTC", () => {
    const url = googleCalendarUrl({
      title: "Screen",
      start: new Date("2026-06-15T18:00:00.000Z"),
      end: new Date("2026-06-15T19:00:00.000Z"),
    })
    expect(url).toContain("https://calendar.google.com/calendar/render?")
    expect(url).toContain("dates=20260615T180000Z%2F20260615T190000Z")
    expect(url).toContain("text=Screen")
  })

  it("builds an Outlook compose link", () => {
    const url = outlookCalendarUrl({
      title: "Screen",
      start: new Date("2026-06-15T18:00:00.000Z"),
      end: new Date("2026-06-15T19:00:00.000Z"),
      location: "Room A",
    })
    expect(url.startsWith("https://outlook.live.com/calendar/0/deeplink/compose?")).toBe(true)
    expect(url).toContain("subject=Screen")
    expect(url).toContain("location=Room+A")
  })
})

describe("civil dates", () => {
  it("starts a Monday week", () => {
    expect(startOfWeek("2026-12-09", 1)).toBe("2026-12-07")
  })
  it("starts a Sunday week", () => {
    expect(startOfWeek("2026-12-09", 0)).toBe("2026-12-06")
  })
  it("shifts across a month boundary", () => {
    expect(shift("2026-12-31", 1)).toBe("2027-01-01")
  })
  it("covers a month with 42 days", () => {
    const grid = monthGrid("2026-12-15", 1)
    expect(grid).toHaveLength(42)
    expect(grid[0]).toBe("2026-11-30")
    expect(grid.includes("2026-12-01")).toBe(true)
    expect(grid.includes("2026-12-31")).toBe(true)
  })
})