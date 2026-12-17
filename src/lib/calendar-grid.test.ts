import { describe, expect, it } from "vitest"
import { addDaysKey, addMonthsKey, formatDateKey, isDateKey, monthGrid, monthLabel, timeSteps } from "./calendar-grid"

describe("monthGrid", () => {
  it("starts on Monday and always has 6 weeks", () => {
    const weeks = monthGrid(2026, 12)
    expect(weeks).toHaveLength(6)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    // 1 Dec 2026 is a Tuesday, so the grid opens on Monday 30 Nov.
    expect(weeks[0][0]).toBe("2026-11-30")
    expect(weeks[0][1]).toBe("2026-12-01")
    expect(weeks[5][6]).toBe("2027-01-10")
  })

  it("handles a month that starts on Monday and leap February", () => {
    expect(monthGrid(2027, 2)[0][0]).toBe("2027-02-01")
    expect(monthGrid(2028, 2).flat()).toContain("2028-02-29")
  })
})

describe("date key math", () => {
  it("adds days across month and year ends", () => {
    expect(addDaysKey("2026-12-31", 1)).toBe("2027-01-01")
    expect(addDaysKey("2026-03-01", -1)).toBe("2026-02-28")
  })

  it("adds months and clamps the day", () => {
    expect(addMonthsKey("2026-01-31", 1)).toBe("2026-02-28")
    expect(addMonthsKey("2026-01-15", -1)).toBe("2025-12-15")
    expect(addMonthsKey("2028-02-29", 12)).toBe("2029-02-28")
  })

  it("validates keys", () => {
    expect(isDateKey("2026-12-17")).toBe(true)
    expect(isDateKey("2026-02-30")).toBe(false)
    expect(isDateKey("")).toBe(false)
    expect(isDateKey("17/12/2026")).toBe(false)
  })

  it("formats labels without time zone drift", () => {
    expect(formatDateKey("2026-03-02")).toBe("Mar 2, 2026")
    expect(monthLabel(2026, 12)).toBe("December 2026")
  })
})

describe("timeSteps", () => {
  it("lists 96 quarter hours and keeps an off-step value", () => {
    expect(timeSteps()).toHaveLength(96)
    expect(timeSteps()[41]).toBe("10:15")
    expect(timeSteps("10:07")).toContain("10:07")
    expect(timeSteps("10:07")).toHaveLength(97)
  })
})
