import { describe, expect, it } from "vitest"
import { csvCell, toCsv } from "./csv"

describe("csvCell", () => {
  it("quotes commas, quotes, newlines and padded text", () => {
    expect(csvCell("plain")).toBe("plain")
    expect(csvCell("a,b")).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"')
    expect(csvCell(" padded")).toBe('" padded"')
  })

  it("neutralizes spreadsheet formulas in text", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"")
    expect(csvCell("+1")).toBe("'+1")
    expect(csvCell("-5")).toBe("'-5")
    expect(csvCell("@sum")).toBe("'@sum")
  })

  it("leaves numbers, booleans and empty values alone", () => {
    expect(csvCell(-5)).toBe("-5")
    expect(csvCell(true)).toBe("true")
    expect(csvCell(null)).toBe("")
    expect(csvCell(undefined)).toBe("")
    expect(csvCell(new Date("2026-12-06T00:00:00Z"))).toBe("2026-12-06T00:00:00.000Z")
  })
})

describe("toCsv", () => {
  it("writes a BOM, a header row and CRLF line endings", () => {
    const csv = toCsv([{ a: "x", b: 1 }], [
      { header: "A", value: (r) => r.a },
      { header: "B", value: (r) => r.b },
    ])
    expect(csv).toBe("﻿A,B\r\nx,1\r\n")
  })
})
