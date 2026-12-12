import { describe, expect, it } from "vitest"
import ICAL from "ical.js"
import { buildIcs, escapeText, fold, type IcsEvent } from "./ics"

const timed: IcsEvent = {
  uid: "interview-1@carrel.test",
  sequence: 2,
  start: new Date("2026-06-15T18:00:00.000Z"),
  end: new Date("2026-06-15T19:00:00.000Z"),
  allDay: false,
  summary: "Screen · Northwind",
  description: "Line one\nLine two, with a comma; and a semicolon",
  location: "Room A",
  url: "https://meet.example/abc",
  status: "CONFIRMED",
}

describe("buildIcs", () => {
  it("writes a timed event in UTC", () => {
    const ics = buildIcs("Carrel", [timed])
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true)
    expect(ics).toContain("PRODID:-//Carrel//Calendar//EN")
    expect(ics).toContain("DTSTART:20260615T180000Z")
    expect(ics).toContain("DTEND:20260615T190000Z")
    expect(ics).toContain("UID:interview-1@carrel.test")
    expect(ics).toContain("SEQUENCE:2")
    expect(ics).toContain("STATUS:CONFIRMED")
    expect(ics).toContain("DESCRIPTION:Line one\\nLine two\\, with a comma\\; and a semicolon")
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true)
  })

  it("writes an all-day event with an exclusive end date", () => {
    const ics = buildIcs("Carrel", [
      { ...timed, allDay: true, date: "2026-12-06", description: null, location: null, url: null },
    ])
    expect(ics).toContain("DTSTART;VALUE=DATE:20261206")
    expect(ics).toContain("DTEND;VALUE=DATE:20261207")
    expect(ics).not.toContain("DTSTART:2026")
  })

  it("marks a cancelled interview", () => {
    const ics = buildIcs("Carrel", [{ ...timed, status: "CANCELLED", description: null, location: null, url: null }])
    expect(ics).toContain("STATUS:CANCELLED")
  })

  it("parses with the RFC 5545 parser", () => {
    const ics = buildIcs("Carrel", [
      timed,
      { ...timed, uid: "task-1@carrel.test", allDay: true, date: "2026-12-06", summary: "Review the posting", description: null, location: null, url: null },
    ])
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75)
    const calendar = new ICAL.Component(ICAL.parse(ics))
    const events = calendar.getAllSubcomponents("vevent").map((component) => new ICAL.Event(component))
    expect(events.map((event) => event.summary)).toEqual(["Screen · Northwind", "Review the posting"])
    expect(events[0]?.startDate.toJSDate().toISOString()).toBe("2026-06-15T18:00:00.000Z")
    expect(events[1]?.startDate.isDate).toBe(true)
  })

  it("folds a long line at 75 octets", () => {
    const folded = fold(`SUMMARY:${"a".repeat(80)}`)
    const [first, second] = folded.split("\r\n")
    expect(Buffer.byteLength(first!)).toBeLessThanOrEqual(75)
    expect(second?.startsWith(" ")).toBe(true)
  })
})

describe("escapeText", () => {
  it("escapes the TEXT delimiters", () => {
    expect(escapeText("a\\b,c;d\ne")).toBe("a\\\\b\\,c\\;d\\ne")
  })
})