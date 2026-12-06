/**
 * RFC 4180 CSV with formula-injection protection.
 *
 * Cells starting with = + - @ (or a tab/CR) would run as formulas in Excel,
 * Sheets and LibreOffice. They are prefixed with a single quote, the OWASP
 * recommendation, so exported data opens as text.
 */

export type CsvValue = string | number | boolean | null | undefined | Date

const FORMULA_START = /^[=+\-@\t\r]/

export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return ""
  let text = value instanceof Date ? value.toISOString() : String(value)
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) || text !== text.trim() ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv<T>(rows: readonly T[], columns: readonly { header: string; value: (row: T) => CsvValue }[]): string {
  const lines = [columns.map((c) => csvCell(c.header)).join(",")]
  for (const row of rows) lines.push(columns.map((c) => csvCell(c.value(row))).join(","))
  // CRLF per RFC 4180; BOM so Excel opens UTF-8 correctly.
  return `﻿${lines.join("\r\n")}\r\n`
}
