#!/usr/bin/env node
// Deterministic repository checks. Run with `pnpm check:repo` (also part of `pnpm check`
// and the pre-commit hook). Each check exists because a mistake once slipped through.
//
// 1. Migrations: names are `<14-digit timestamp>_<snake_case>.sql`, timestamps and names are
//    unique. (2026-12-06: a Phase 06 migration reused 001200, already phase05_contacts_list.)
// 2. pgTAP suites: start with `begin;`, end with `rollback;`, and declare plan(N) equal to the
//    number of assertions written into tap_out. (Keeps "N/N passed" honest.)
// 3. Public docs: internal working notes (docs/superpowers/) are never tracked, and tracked
//    Markdown does not describe the maintainer's personal use (their agent, inbox, counts).
//    (2026-12-17: a design spec and progress notes described one person's setup in a public repo.)
import { execFileSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("..", import.meta.url))
const errors = []

// 1. Migrations ---------------------------------------------------------------
const migrationsDir = join(root, "supabase", "migrations")
const migrations = readdirSync(migrationsDir).filter((f) => !f.startsWith("."))
const seenStamp = new Map()
const seenName = new Map()
for (const file of migrations) {
  const m = /^(\d{14})_([a-z0-9]+(?:_[a-z0-9]+)*)\.sql$/.exec(file)
  if (!m) {
    errors.push(`migration ${file}: name must be <14-digit timestamp>_<snake_case>.sql`)
    continue
  }
  const [, stamp, name] = m
  if (seenStamp.has(stamp)) errors.push(`migration ${file}: timestamp ${stamp} already used by ${seenStamp.get(stamp)}`)
  if (seenName.has(name)) errors.push(`migration ${file}: name ${name} already used by ${seenName.get(name)}`)
  seenStamp.set(stamp, file)
  seenName.set(name, file)
}

// 2. pgTAP suites -------------------------------------------------------------
const ASSERTION = /insert into tap_out \(line\) select (?!plan\(|finish\(|\*)([a-z_]+)\(/g
const testsDir = join(root, "supabase", "tests")
for (const file of readdirSync(testsDir).filter((f) => f.endsWith(".test.sql"))) {
  const sql = readFileSync(join(testsDir, file), "utf8").replace(/\r\n/g, "\n")
  const code = sql.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim()
  if (!/^begin;/.test(code)) errors.push(`pgTAP ${file}: first statement must be "begin;"`)
  if (!/rollback;$/.test(code)) errors.push(`pgTAP ${file}: last statement must be "rollback;" (tests never commit)`)
  const plans = [...code.matchAll(/select plan\((\d+)\)/g)]
  if (plans.length !== 1) {
    errors.push(`pgTAP ${file}: expected exactly one plan(N), found ${plans.length}`)
    continue
  }
  const planned = Number(plans[0][1])
  const written = [...code.matchAll(ASSERTION)].length
  if (planned !== written) errors.push(`pgTAP ${file}: plan(${planned}) but ${written} assertions`)
}

// 3. Public docs -------------------------------------------------------------
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
  .split("\0")
  .filter(Boolean)
for (const file of tracked.filter((f) => f.startsWith("docs/superpowers/"))) {
  errors.push(`public docs ${file}: internal notes stay untracked (docs/superpowers/ is in .gitignore)`)
}
const PERSONAL = [
  /\bthe owner (runs|uses|connected|imported|applied)\b/i,
  /\bowner'?s (grok|agent|assistant|gmail|inbox|linkedin|applications)\b/i,
  /\b(my|our) (grok|gmail|linkedin)\b/i,
  /[a-z0-9._%+-]+@gmail\.com/i,
]
for (const file of tracked.filter((f) => f.endsWith(".md"))) {
  const lines = readFileSync(join(root, file), "utf8").split(/\r?\n/)
  lines.forEach((line, i) => {
    const hit = PERSONAL.find((re) => re.test(line))
    if (hit) errors.push(`public docs ${file}:${i + 1}: describes personal use (${hit}); write it for any user`)
  })
}

if (errors.length) {
  console.error(errors.map((e) => `✖ ${e}`).join("\n"))
  console.error(`\ncheck:repo failed (${errors.length})`)
  process.exit(1)
}
console.log(`check:repo ok (${migrations.length} migrations, pgTAP plans match)`)
