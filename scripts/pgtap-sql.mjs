#!/usr/bin/env node
// Prints one pgTAP suite as a single SQL batch for a plain SQL tool (the Supabase MCP
// `execute_sql`, the SQL editor or psql). Usage:
//
//   pnpm pgtap:sql supabase/tests/rls_phase06.test.sql
//
// Comment-only lines are dropped. The suite's final `select ... from tap_out ...` is replaced
// by one verdict row, so the result is decided by the database, not by reading TAP output:
//
//   verdict | planned | passed | failed | other
//   PASS    | 10      | 10     | 0      | 1..10
//
// PASS only when passed = planned and nothing failed. The transaction still ends in rollback.
import { readFileSync } from "node:fs"

const file = process.argv[2]
if (!file) {
  console.error("usage: pnpm pgtap:sql <supabase/tests/*.test.sql>")
  process.exit(2)
}
const sql = readFileSync(file, "utf8").replace(/\r\n/g, "\n")
const lines = sql.split("\n").filter((l) => !/^\s*--/.test(l) && l.trim() !== "")
const plan = /select plan\((\d+)\)/.exec(sql)
if (!plan) {
  console.error(`${file}: no plan(N)`)
  process.exit(1)
}
const last = lines.length - 1
if (lines[last].trim() !== "rollback;") {
  console.error(`${file}: must end with rollback;`)
  process.exit(1)
}
const finalSelect = lines.findLastIndex((l) => /^select .* from tap_out\b.*;$/.test(l.trim()))
if (finalSelect === -1) {
  console.error(`${file}: no final "select ... from tap_out" line to replace`)
  process.exit(1)
}
const planned = Number(plan[1])
lines[finalSelect] = `select case when count(*) filter (where line like 'ok %') = ${planned}
  and count(*) filter (where line like 'not ok %') = 0 then 'PASS' else 'FAIL' end as verdict,
  ${planned} as planned,
  count(*) filter (where line like 'ok %') as passed,
  count(*) filter (where line like 'not ok %') as failed,
  string_agg(line, E'\\n' order by n) filter (where line not like 'ok %') as other
from tap_out;`
process.stdout.write(lines.join("\n") + "\n")
