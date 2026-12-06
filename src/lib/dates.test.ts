import { describe, expect, it } from "vitest"
import { dateKeyToInstant, zonedDateKey, zonedDayRange, zonedMidnight } from "./dates"

describe("zonedMidnight", () => {
  it("handles a fixed offset zone", () => {
    expect(zonedMidnight(2026, 12, 5, "America/Sao_Paulo").toISOString()).toBe("2026-12-05T03:00:00.000Z")
  })
  it("handles UTC", () => {
    expect(zonedMidnight(2026, 1, 1, "UTC").toISOString()).toBe("2026-01-01T00:00:00.000Z")
  })
  it("handles a positive offset with half hour", () => {
    expect(zonedMidnight(2026, 6, 1, "Asia/Kolkata").toISOString()).toBe("2026-05-31T18:30:00.000Z")
  })
})

describe("zonedDayRange across DST", () => {
  it("spring forward day in New York is 23 hours", () => {
    // 2026-03-08: clocks go from 02:00 to 03:00 local.
    const { start, end } = zonedDayRange(new Date("2026-03-08T15:00:00Z"), "America/New_York")
    expect(start.toISOString()).toBe("2026-03-08T05:00:00.000Z")
    expect(end.toISOString()).toBe("2026-03-09T04:00:00.000Z")
    expect((end.getTime() - start.getTime()) / 3_600_000).toBe(23)
  })
  it("fall back day in Berlin is 25 hours", () => {
    // 2026-10-25: clocks go from 03:00 back to 02:00 local.
    const { start, end } = zonedDayRange(new Date("2026-10-25T12:00:00Z"), "Europe/Berlin")
    expect(start.toISOString()).toBe("2026-10-24T22:00:00.000Z")
    expect(end.toISOString()).toBe("2026-10-25T23:00:00.000Z")
  })
  it("uses the local date, not the UTC date", () => {
    // 01:00 UTC on Dec 6 is still Dec 5 in São Paulo.
    const now = new Date("2026-12-06T01:00:00Z")
    expect(zonedDateKey(now, "America/Sao_Paulo")).toBe("2026-12-05")
    expect(zonedDayRange(now, "America/Sao_Paulo").start.toISOString()).toBe("2026-12-05T03:00:00.000Z")
  })
})

describe("dateKeyToInstant", () => {
  it("parses valid dates", () => {
    expect(dateKeyToInstant("2026-12-24", "UTC")?.toISOString()).toBe("2026-12-24T00:00:00.000Z")
  })
  it("rejects invalid dates", () => {
    expect(dateKeyToInstant("2026-02-30", "UTC")).toBeNull()
    expect(dateKeyToInstant("24/12/2026", "UTC")).toBeNull()
  })
})
